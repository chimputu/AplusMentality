import type { Role } from '@/generated/prisma/enums';
import { prisma } from '@/lib/prisma';
import { mirrorUserRoleMetadataToClerk } from '@/lib/clerk/safety';
import { writeAuditLog, writeSecurityAuditEvent } from '@/lib/security/audit';
import { resolveEventTimestamp } from '@/lib/clerk/organization-sync';

export interface ClerkEmailAddressPayload {
  id: string;
  email_address: string;
  verification?: { status?: string | null } | null;
}

export interface ClerkPhoneNumberPayload {
  id: string;
  phone_number: string;
  verification?: { status?: string | null } | null;
}

export interface ClerkUserPayload {
  id: string;
  email_addresses?: ClerkEmailAddressPayload[];
  primary_email_address_id?: string | null;
  phone_numbers?: ClerkPhoneNumberPayload[];
  primary_phone_number_id?: string | null;
  username?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  image_url?: string | null;
  banned?: boolean | null;
  locked?: boolean | null;
  updated_at?: number | string | null;
  created_at?: number | string | null;
}

export interface ExtractedClerkIdentity {
  clerkId: string;
  email: string;
  emailVerified: boolean;
  phone: string | null;
  username: string;
  firstName: string | null;
  lastName: string | null;
  name: string | null;
  imageUrl: string | null;
  banned: boolean;
  locked: boolean;
}

/**
 * Extract ONLY Clerk-owned identity fields. Never reads or syncs secrets
 * (password hashes, TOTP secrets, backup codes, external OAuth tokens, etc.).
 */
export function extractClerkIdentity(data: ClerkUserPayload): ExtractedClerkIdentity | null {
  const emails = data.email_addresses ?? [];
  const primaryEmailObj =
    emails.find((e) => e.id === data.primary_email_address_id) ?? emails[0];
  const primaryEmail = primaryEmailObj?.email_address?.trim().toLowerCase();
  if (!primaryEmail) return null;

  const emailVerified = primaryEmailObj?.verification?.status === 'verified';

  const phones = data.phone_numbers ?? [];
  const primaryPhoneObj =
    phones.find((p) => p.id === data.primary_phone_number_id) ?? phones[0];
  const phone = primaryPhoneObj?.phone_number?.trim() || null;

  const firstName = data.first_name?.trim() || null;
  const lastName = data.last_name?.trim() || null;
  const name = `${firstName || ''} ${lastName || ''}`.trim() || null;
  const username = data.username?.trim()
    ? data.username.trim().replace(/^@/, '').toLowerCase()
    : primaryEmail;

  return {
    clerkId: data.id,
    email: primaryEmail,
    emailVerified,
    phone,
    username,
    firstName,
    lastName,
    name,
    imageUrl: data.image_url?.trim() || null,
    banned: Boolean(data.banned),
    locked: Boolean(data.locked),
  };
}

function isIdentityUnchanged(
  existing: {
    email: string;
    emailVerified: boolean;
    phone: string | null;
    username: string | null;
    firstName: string | null;
    lastName: string | null;
    name: string | null;
    imageUrl: string | null;
    banned: boolean;
    locked: boolean;
  },
  identity: ExtractedClerkIdentity,
): boolean {
  return (
    existing.email.toLowerCase() === identity.email &&
    existing.emailVerified === identity.emailVerified &&
    (existing.phone ?? null) === identity.phone &&
    (existing.username ?? null) === identity.username &&
    (existing.firstName ?? null) === identity.firstName &&
    (existing.lastName ?? null) === identity.lastName &&
    (existing.name ?? null) === identity.name &&
    (existing.imageUrl ?? null) === identity.imageUrl &&
    existing.banned === identity.banned &&
    existing.locked === identity.locked
  );
}

/**
 * Sync user.created / user.updated from Clerk webhook into Postgres:
 * - Idempotent and order-tolerant via User.lastSyncedAt.
 * - Syncs all Clerk-owned identity fields: firstName, lastName, name, username,
 *   primary email + emailVerified, phone, imageUrl, banned, locked. Never syncs secrets.
 * - Role grant security (replaces C5 email-based linking):
 *   ANY role above STUDENT (TUTOR, LECTURER, ADMIN, SUPER_ADMIN) is granted ONLY from
 *   a PENDING, unexpired Invitation recorded in Postgres AND only when emailVerified === true in Clerk.
 *   Never grants elevated roles via email matching against existing User rows or client metadata.
 * - Mirrors authoritative DB role & institutionId back into Clerk publicMetadata when role/institution is assigned.
 */
export async function syncUserFromClerkWebhook(
  data: ClerkUserPayload,
  eventTimestampInput?: number | string | Date | null,
  requestId?: string | null,
): Promise<{
  status: 'created' | 'updated' | 'skipped_unverified' | 'skipped_stale' | 'skipped_unchanged' | 'blocked_email_collision' | 'no_email';
  role?: Role;
  invitationAcceptedId?: string;
}> {
  const identity = extractClerkIdentity(data);
  if (!identity) {
    return { status: 'no_email' };
  }

  const eventTimestamp = resolveEventTimestamp(
    eventTimestampInput ?? data.updated_at ?? data.created_at ?? Date.now(),
  );
  const now = new Date();

  const existingByClerkId = await prisma.user.findUnique({
    where: { clerkId: identity.clerkId },
    select: {
      id: true,
      clerkId: true,
      email: true,
      emailVerified: true,
      phone: true,
      username: true,
      firstName: true,
      lastName: true,
      name: true,
      imageUrl: true,
      banned: true,
      locked: true,
      role: true,
      institutionId: true,
      onboarded: true,
      lastSyncedAt: true,
    },
  });

  // Order-tolerance: ignore stale out-of-order events older than lastSyncedAt
  if (existingByClerkId?.lastSyncedAt && eventTimestamp < existingByClerkId.lastSyncedAt) {
    return { status: 'skipped_stale', role: existingByClerkId.role };
  }

  // Only look up a PENDING, unexpired Invitation when email is verified in Clerk
  const pendingInvitation = identity.emailVerified
    ? await prisma.invitation.findFirst({
        where: {
          email: { equals: identity.email, mode: 'insensitive' },
          status: 'PENDING',
          expiresAt: { gt: now },
        },
        orderBy: { createdAt: 'desc' },
      })
    : null;

  // Case 1: User already exists in Postgres by clerkId
  if (existingByClerkId) {
    if (!identity.emailVerified) {
      // Still sync banned/locked/unverified status updates for an existing known clerkId
      // without accepting any invitation or elevating roles.
      if (isIdentityUnchanged(existingByClerkId, identity)) {
        return { status: 'skipped_unchanged', role: existingByClerkId.role };
      }
      await prisma.user.update({
        where: { id: existingByClerkId.id },
        data: {
          email: identity.email,
          emailVerified: false,
          phone: identity.phone,
          username: identity.username,
          firstName: identity.firstName,
          lastName: identity.lastName,
          name: identity.name,
          imageUrl: identity.imageUrl,
          banned: identity.banned,
          locked: identity.locked,
          lastSyncedAt: eventTimestamp,
        },
      });
      return { status: 'updated', role: existingByClerkId.role };
    }

    const shouldAcceptInvitation = Boolean(pendingInvitation);
    if (!shouldAcceptInvitation && isIdentityUnchanged(existingByClerkId, identity)) {
      return { status: 'skipped_unchanged', role: existingByClerkId.role };
    }

    const updatedResult = await prisma.$transaction(async (tx) => {
      // Atomically claim the invitation inside the same transaction with a PENDING + unexpired check
      // so concurrent duplicate Svix webhook deliveries cannot grant the role twice.
      let claimedInvitation = false;
      if (pendingInvitation) {
        const claimed = await tx.invitation.updateMany({
          where: {
            id: pendingInvitation.id,
            status: 'PENDING',
            expiresAt: { gt: now },
          },
          data: { status: 'ACCEPTED', acceptedAt: now },
        });
        claimedInvitation = claimed.count === 1;
      }

      const roleData =
        claimedInvitation && pendingInvitation
          ? {
              role: pendingInvitation.role,
              institutionId:
                pendingInvitation.role === 'SUPER_ADMIN' ? null : pendingInvitation.institutionId,
              onboarded: true,
            }
          : {};

      const updated = await tx.user.update({
        where: { id: existingByClerkId.id },
        data: {
          email: identity.email,
          emailVerified: identity.emailVerified,
          phone: identity.phone,
          username: identity.username,
          firstName: identity.firstName,
          lastName: identity.lastName,
          name: identity.name,
          imageUrl: identity.imageUrl,
          banned: identity.banned,
          locked: identity.locked,
          lastSyncedAt: eventTimestamp,
          ...roleData,
        },
      });

      if (claimedInvitation && pendingInvitation) {
        await writeAuditLog(tx, {
          actorId: 'system:clerk-webhook',
          action: 'invitation.accepted',
          targetType: 'invitation',
          targetId: pendingInvitation.id,
          metadata: {
            userId: updated.id,
            clerkId: identity.clerkId,
            email: identity.email,
            role: pendingInvitation.role,
            institutionId: pendingInvitation.institutionId,
          },
        });
        await writeSecurityAuditEvent(tx, {
          actorId: 'system:clerk-webhook',
          tenantId: pendingInvitation.institutionId,
          action: 'user.invitation.accepted',
          entityType: 'invitation',
          entityId: pendingInvitation.id,
          requestId,
        });
        if (existingByClerkId.role !== updated.role) {
          await writeAuditLog(tx, {
            actorId: 'system:clerk-webhook',
            action: 'user.role.changed',
            targetType: 'user',
            targetId: updated.id,
            metadata: {
              previousRole: existingByClerkId.role,
              newRole: updated.role,
              source: 'invitation',
              invitationId: pendingInvitation.id,
            },
          });
          await writeSecurityAuditEvent(tx, {
            actorId: 'system:clerk-webhook',
            tenantId: updated.institutionId,
            action: 'user.role.changed',
            entityType: 'user',
            entityId: updated.id,
            requestId,
          });
        }
      }

      return { updated, claimedInvitation };
    });

    if (updatedResult.claimedInvitation && pendingInvitation) {
      await mirrorUserRoleMetadataToClerk(
        identity.clerkId,
        updatedResult.updated.role,
        updatedResult.updated.institutionId,
      );
    }

    return {
      status: 'updated',
      role: updatedResult.updated.role,
      ...(updatedResult.claimedInvitation && pendingInvitation
        ? { invitationAcceptedId: pendingInvitation.id }
        : {}),
    };
  }

  // Case 2: Brand-new clerkId (not yet in Postgres)
  // SECURITY: Require verified email in Clerk before provisioning/accepting any invitation
  if (!identity.emailVerified) {
    console.warn('[Webhook] Skipping new user provisioning for unverified email address');
    return { status: 'skipped_unverified' };
  }

  // SECURITY: NEVER link by email to an existing user record (forged-email takeover defense).
  // Any role above STUDENT can ONLY come from a PENDING, unexpired Invitation in Postgres.
  const existingByEmail = await prisma.user.findUnique({
    where: { email: identity.email },
    select: { id: true, clerkId: true, role: true },
  });

  if (existingByEmail) {
    console.warn(
      '[Webhook] Blocked email-based account linking for existing user (role above STUDENT or different clerkId)',
    );
    return { status: 'blocked_email_collision' };
  }

  const createdResult = await prisma.$transaction(async (tx) => {
    // Atomically claim the invitation inside the same transaction with a PENDING + unexpired check
    // so concurrent duplicate Svix deliveries cannot grant the role twice.
    let claimedInvitation = false;
    if (pendingInvitation) {
      const claimed = await tx.invitation.updateMany({
        where: {
          id: pendingInvitation.id,
          status: 'PENDING',
          expiresAt: { gt: now },
        },
        data: { status: 'ACCEPTED', acceptedAt: now },
      });
      claimedInvitation = claimed.count === 1;
    }

    const assignedRole: Role =
      claimedInvitation && pendingInvitation ? pendingInvitation.role : 'STUDENT';
    const assignedInstitutionId: string | null =
      assignedRole === 'SUPER_ADMIN'
        ? null
        : claimedInvitation && pendingInvitation
          ? pendingInvitation.institutionId
          : null;
    const assignedOnboarded = Boolean(claimedInvitation && pendingInvitation);

    const user = await tx.user.create({
      data: {
        clerkId: identity.clerkId,
        email: identity.email,
        emailVerified: true,
        phone: identity.phone,
        username: identity.username,
        firstName: identity.firstName,
        lastName: identity.lastName,
        name: identity.name,
        imageUrl: identity.imageUrl,
        banned: identity.banned,
        locked: identity.locked,
        lastSyncedAt: eventTimestamp,
        role: assignedRole,
        institutionId: assignedInstitutionId,
        onboarded: assignedOnboarded,
      },
    });

    if (claimedInvitation && pendingInvitation) {
      await writeAuditLog(tx, {
        actorId: 'system:clerk-webhook',
        action: 'invitation.accepted',
        targetType: 'invitation',
        targetId: pendingInvitation.id,
        metadata: {
          userId: user.id,
          clerkId: identity.clerkId,
          email: identity.email,
          role: assignedRole,
          institutionId: assignedInstitutionId,
        },
      });
      await writeSecurityAuditEvent(tx, {
        actorId: 'system:clerk-webhook',
        tenantId: assignedInstitutionId,
        action: 'user.invitation.accepted',
        entityType: 'invitation',
        entityId: pendingInvitation.id,
        requestId,
      });
    }

    return { user, claimedInvitation };
  });

  await mirrorUserRoleMetadataToClerk(
    identity.clerkId,
    createdResult.user.role,
    createdResult.user.institutionId,
  );

  return {
    status: 'created',
    role: createdResult.user.role,
    ...(createdResult.claimedInvitation && pendingInvitation
      ? { invitationAcceptedId: pendingInvitation.id }
      : {}),
  };
}
