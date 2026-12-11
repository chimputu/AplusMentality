import { clerkClient } from '@clerk/nextjs/server';
import type { Role } from '@/generated/prisma/enums';
import { prisma } from '@/lib/prisma';
import { assertSafeClerkWriteEnv } from '@/lib/clerk/safety';
import {
  assertCanAssignRole,
  assertRoleInstitutionInvariant,
  RoleAuthorizationError,
  RoleConstraintError,
} from '@/lib/auth/role-guards';
import { writeAuditLog, writeSecurityAuditEvent } from '@/lib/security/audit';

export const DEFAULT_INVITATION_TTL_DAYS = 7;

export class InvitationError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'InvitationError';
  }
}

export interface InvitationActor {
  id: string;
  clerkId: string;
  role: Role;
  institutionId: string | null;
}

export interface CreateInvitationInput {
  email: string;
  role: Role;
  institutionId?: string | null;
  expiresInDays?: number;
}

export interface DirectAddUserInput {
  email: string;
  firstName?: string;
  lastName?: string;
  role: Role;
  institutionId?: string | null;
  expiresInDays?: number;
}

function normalizeEmail(email: string): string {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    throw new InvitationError('A valid email address is required.', 400);
  }
  return trimmed;
}

function getRedirectUrlForRole(role: Role): string {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  switch (role) {
    case 'SUPER_ADMIN':
    case 'ADMIN':
      return `${baseUrl}/admin`;
    case 'LECTURER':
      return `${baseUrl}/lecturer`;
    case 'TUTOR':
      return `${baseUrl}/tutor`;
    default:
      return `${baseUrl}/student`;
  }
}

function resolveExpiresAt(days?: number): { expiresInDays: number; expiresAt: Date } {
  const expiresInDays = days && Number.isInteger(days) && days >= 1 && days <= 30
    ? days
    : DEFAULT_INVITATION_TTL_DAYS;
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
  return { expiresInDays, expiresAt };
}

async function assertInstitutionAcceptsInvitations(institutionId: string) {
  const institution = await prisma.university.findUnique({
    where: { id: institutionId },
    select: { id: true, name: true, isActive: true, archivedAt: true },
  });
  if (!institution) {
    throw new InvitationError('Target institution not found.', 404);
  }
  if (institution.archivedAt || !institution.isActive) {
    throw new InvitationError('Cannot send invitations for an archived or inactive institution.', 400);
  }
  return institution;
}

function assertActorCanManageInvitation(
  actor: InvitationActor,
  invitation: { role: Role; institutionId: string | null },
) {
  if (actor.role === 'SUPER_ADMIN') return;
  if (actor.role !== 'ADMIN' || !actor.institutionId) {
    throw new RoleAuthorizationError('Only administrators can manage invitations.');
  }
  if (invitation.institutionId !== actor.institutionId) {
    throw new RoleAuthorizationError('You can only manage invitations for your own university.');
  }
  if (invitation.role === 'ADMIN' || invitation.role === 'SUPER_ADMIN') {
    throw new RoleAuthorizationError('University ADMINs cannot manage ADMIN or SUPER_ADMIN invitations.');
  }
}

/**
 * Flow (a): Invite by link — creates a Clerk invitation carrying publicMetadata { role, institutionId }
 * and records a PENDING Invitation row in Postgres.
 *
 * Security rules:
 * - SUPER_ADMIN is NEVER available from the invite form.
 * - University ADMINs may invite LECTURER, TUTOR, or STUDENT for their own university only, never ADMIN.
 * - Every non-SUPER_ADMIN invitation requires a non-archived institutionId.
 */
export async function createInvitationByLink(
  actor: InvitationActor,
  input: CreateInvitationInput,
  requestId?: string | null,
) {
  const email = normalizeEmail(input.email);
  assertCanAssignRole(actor.role, null, input.role, { viaInviteForm: true });

  let targetInstitutionId: string | null = null;
  if (actor.role === 'ADMIN') {
    if (!actor.institutionId) {
      throw new RoleConstraintError('Your admin account is not assigned to an institution.');
    }
    if (input.institutionId && input.institutionId !== actor.institutionId) {
      throw new RoleAuthorizationError('University ADMINs can only invite users to their own university.');
    }
    targetInstitutionId = actor.institutionId;
  } else if (actor.role === 'SUPER_ADMIN') {
    targetInstitutionId = input.institutionId ?? null;
  } else {
    throw new RoleAuthorizationError('Only administrators can send invitations.');
  }

  assertRoleInstitutionInvariant(input.role, targetInstitutionId, true);
  if (targetInstitutionId) {
    await assertInstitutionAcceptsInvitations(targetInstitutionId);
  }

  assertSafeClerkWriteEnv({ allowLiveInProduction: process.env.NODE_ENV === 'production' });
  const { expiresInDays, expiresAt } = resolveExpiresAt(input.expiresInDays);
  const redirectUrl = getRedirectUrlForRole(input.role);

  const client = await clerkClient();
  const clerkInv = await client.invitations.createInvitation({
    emailAddress: email,
    publicMetadata: {
      role: input.role,
      institutionId: targetInstitutionId,
    },
    redirectUrl,
    expiresInDays,
    ignoreExisting: true,
  });

  const invitation = await prisma.$transaction(async (tx) => {
    const created = await tx.invitation.create({
      data: {
        clerkInvitationId: clerkInv.id,
        email,
        role: input.role,
        institutionId: targetInstitutionId,
        invitedById: actor.id,
        status: 'PENDING',
        expiresAt,
      },
      include: {
        institution: { select: { id: true, name: true, shortName: true } },
      },
    });

    await writeAuditLog(tx, {
      actorId: actor.id,
      action: 'invitation.created',
      targetType: 'invitation',
      targetId: created.id,
      metadata: {
        mode: 'link',
        clerkInvitationId: clerkInv.id,
        email,
        role: input.role,
        institutionId: targetInstitutionId,
        expiresAt: expiresAt.toISOString(),
      },
    });

    await writeSecurityAuditEvent(tx, {
      actorId: actor.id,
      tenantId: targetInstitutionId,
      action: 'user.invitation.sent',
      entityType: 'invitation',
      entityId: created.id,
      requestId,
    });

    return created;
  });

  return {
    invitation,
    invitationUrl: clerkInv.url ?? null,
    emailSent: true,
  };
}

/**
 * Flow (b): Add directly (SUPER_ADMIN only) — creates the user via Clerk Backend API,
 * sends a Clerk confirmation invitation so the user confirms their email, records a PENDING
 * Invitation row, and provisions the local User row.
 */
export async function addUserDirectlyAndInvite(
  actor: InvitationActor,
  input: DirectAddUserInput,
  requestId?: string | null,
) {
  if (actor.role !== 'SUPER_ADMIN') {
    throw new RoleAuthorizationError('Only a SUPER_ADMIN can add users directly.');
  }

  const email = normalizeEmail(input.email);
  const targetInstitutionId = input.role === 'SUPER_ADMIN' ? null : (input.institutionId ?? null);

  assertRoleInstitutionInvariant(input.role, targetInstitutionId, true);
  if (targetInstitutionId) {
    await assertInstitutionAcceptsInvitations(targetInstitutionId);
  }

  assertSafeClerkWriteEnv({ allowLiveInProduction: process.env.NODE_ENV === 'production' });
  const { expiresInDays, expiresAt } = resolveExpiresAt(input.expiresInDays);
  const redirectUrl = getRedirectUrlForRole(input.role);

  const client = await clerkClient();
  const firstName = input.firstName?.trim() || undefined;
  const lastName = input.lastName?.trim() || undefined;

  const clerkUser = await client.users.createUser({
    emailAddress: [email],
    firstName,
    lastName,
    skipPasswordRequirement: true,
    publicMetadata: {
      role: input.role,
      institutionId: targetInstitutionId,
    },
  });

  let clerkInv;
  try {
    clerkInv = await client.invitations.createInvitation({
      emailAddress: email,
      publicMetadata: {
        role: input.role,
        institutionId: targetInstitutionId,
      },
      redirectUrl,
      expiresInDays,
      ignoreExisting: true,
    });
  } catch (err) {
    // Roll back Clerk user creation if confirmation invitation fails
    await client.users.deleteUser(clerkUser.id).catch(() => {});
    throw err;
  }

  const fullName = [firstName, lastName].filter(Boolean).join(' ') || null;

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { clerkId: clerkUser.id },
      update: {
        email,
        firstName: firstName ?? null,
        lastName: lastName ?? null,
        name: fullName,
        role: input.role,
        institutionId: targetInstitutionId,
        onboarded: true,
      },
      create: {
        clerkId: clerkUser.id,
        email,
        emailVerified: false,
        firstName: firstName ?? null,
        lastName: lastName ?? null,
        name: fullName,
        role: input.role,
        institutionId: targetInstitutionId,
        onboarded: true,
      },
    });

    const invitation = await tx.invitation.create({
      data: {
        clerkInvitationId: clerkInv.id,
        email,
        role: input.role,
        institutionId: targetInstitutionId,
        invitedById: actor.id,
        status: 'PENDING',
        expiresAt,
      },
      include: {
        institution: { select: { id: true, name: true, shortName: true } },
      },
    });

    await writeAuditLog(tx, {
      actorId: actor.id,
      action: 'user.created_direct',
      targetType: 'user',
      targetId: user.id,
      metadata: {
        clerkId: clerkUser.id,
        email,
        role: input.role,
        institutionId: targetInstitutionId,
        invitationId: invitation.id,
        clerkInvitationId: clerkInv.id,
      },
    });

    await writeAuditLog(tx, {
      actorId: actor.id,
      action: 'invitation.created',
      targetType: 'invitation',
      targetId: invitation.id,
      metadata: {
        mode: 'direct',
        clerkInvitationId: clerkInv.id,
        email,
        role: input.role,
        institutionId: targetInstitutionId,
        expiresAt: expiresAt.toISOString(),
      },
    });

    await writeSecurityAuditEvent(tx, {
      actorId: actor.id,
      tenantId: targetInstitutionId,
      action: 'user.created_direct',
      entityType: 'user',
      entityId: user.id,
      requestId,
    });

    await writeSecurityAuditEvent(tx, {
      actorId: actor.id,
      tenantId: targetInstitutionId,
      action: 'user.invitation.sent',
      entityType: 'invitation',
      entityId: invitation.id,
      requestId,
    });

    return { user, invitation };
  });

  return {
    user: result.user,
    invitation: result.invitation,
    invitationUrl: clerkInv.url ?? null,
    emailSent: true,
  };
}

/**
 * Resend an invitation: revokes the previous Clerk invitation, issues a fresh Clerk invitation,
 * marks the previous Invitation row REVOKED, creates a new PENDING Invitation row, and audit logs it.
 */
export async function resendInvitation(
  actor: InvitationActor,
  invitationId: string,
  requestId?: string | null,
) {
  const existing = await prisma.invitation.findUnique({ where: { id: invitationId } });
  if (!existing) {
    throw new InvitationError('Invitation not found.', 404);
  }

  assertActorCanManageInvitation(actor, existing);

  if (existing.status === 'ACCEPTED') {
    throw new InvitationError('Cannot resend an invitation that has already been accepted.', 409);
  }

  if (existing.institutionId) {
    await assertInstitutionAcceptsInvitations(existing.institutionId);
  }

  assertSafeClerkWriteEnv({ allowLiveInProduction: process.env.NODE_ENV === 'production' });
  const client = await clerkClient();

  if (existing.status === 'PENDING') {
    await client.invitations.revokeInvitation(existing.clerkInvitationId).catch(() => {
      // Tolerate already-revoked or expired invitation in Clerk
    });
  }

  const { expiresInDays, expiresAt } = resolveExpiresAt();
  const redirectUrl = getRedirectUrlForRole(existing.role);

  const clerkInv = await client.invitations.createInvitation({
    emailAddress: existing.email,
    publicMetadata: {
      role: existing.role,
      institutionId: existing.institutionId,
    },
    redirectUrl,
    expiresInDays,
    ignoreExisting: true,
  });

  const replacement = await prisma.$transaction(async (tx) => {
    if (existing.status === 'PENDING') {
      await tx.invitation.update({
        where: { id: existing.id },
        data: { status: 'REVOKED' },
      });
    }

    const created = await tx.invitation.create({
      data: {
        clerkInvitationId: clerkInv.id,
        email: existing.email,
        role: existing.role,
        institutionId: existing.institutionId,
        invitedById: actor.id,
        status: 'PENDING',
        expiresAt,
      },
      include: {
        institution: { select: { id: true, name: true, shortName: true } },
      },
    });

    await writeAuditLog(tx, {
      actorId: actor.id,
      action: 'invitation.resent',
      targetType: 'invitation',
      targetId: created.id,
      metadata: {
        previousInvitationId: existing.id,
        previousClerkInvitationId: existing.clerkInvitationId,
        newClerkInvitationId: clerkInv.id,
        email: existing.email,
        role: existing.role,
        institutionId: existing.institutionId,
      },
    });

    await writeSecurityAuditEvent(tx, {
      actorId: actor.id,
      tenantId: existing.institutionId,
      action: 'user.invitation.resent',
      entityType: 'invitation',
      entityId: created.id,
      requestId,
    });

    return created;
  });

  return {
    invitation: replacement,
    invitationUrl: clerkInv.url ?? null,
    emailSent: true,
  };
}

/**
 * Revoke a PENDING invitation in Clerk and mark it REVOKED in Postgres.
 */
export async function revokeInvitation(
  actor: InvitationActor,
  invitationId: string,
  requestId?: string | null,
) {
  const existing = await prisma.invitation.findUnique({ where: { id: invitationId } });
  if (!existing) {
    throw new InvitationError('Invitation not found.', 404);
  }

  assertActorCanManageInvitation(actor, existing);

  if (existing.status === 'ACCEPTED') {
    throw new InvitationError('Cannot revoke an invitation that has already been accepted.', 409);
  }
  if (existing.status === 'REVOKED') {
    return { invitation: existing, alreadyRevoked: true };
  }

  assertSafeClerkWriteEnv({ allowLiveInProduction: process.env.NODE_ENV === 'production' });
  const client = await clerkClient();
  await client.invitations.revokeInvitation(existing.clerkInvitationId).catch(() => {
    // Tolerate already-revoked/expired invitation in Clerk
  });

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.invitation.update({
      where: { id: existing.id },
      data: { status: 'REVOKED' },
    });

    await writeAuditLog(tx, {
      actorId: actor.id,
      action: 'invitation.revoked',
      targetType: 'invitation',
      targetId: saved.id,
      metadata: {
        clerkInvitationId: existing.clerkInvitationId,
        email: existing.email,
        role: existing.role,
        institutionId: existing.institutionId,
      },
    });

    await writeSecurityAuditEvent(tx, {
      actorId: actor.id,
      tenantId: existing.institutionId,
      action: 'user.invitation.revoked',
      entityType: 'invitation',
      entityId: saved.id,
      requestId,
    });

    return saved;
  });

  return { invitation: updated, alreadyRevoked: false };
}

/**
 * List invitations visible to the actor, first expiring any overdue PENDING rows.
 */
export async function listInvitations(actor: InvitationActor) {
  const now = new Date();
  await prisma.invitation.updateMany({
    where: {
      status: 'PENDING',
      expiresAt: { lte: now },
    },
    data: { status: 'EXPIRED' },
  });

  const where =
    actor.role === 'SUPER_ADMIN'
      ? {}
      : {
          institutionId: actor.institutionId ?? '__none__',
          role: { in: ['STUDENT', 'TUTOR', 'LECTURER'] as Role[] },
        };

  return prisma.invitation.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      institution: { select: { id: true, name: true, shortName: true } },
      invitedBy: { select: { id: true, name: true, email: true } },
    },
    take: 100,
  });
}
