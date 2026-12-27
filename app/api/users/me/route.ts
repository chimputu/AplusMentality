import { auth, clerkClient } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { addUserToClerkOrg, APP_ROLE_TO_CLERK } from '@/lib/clerk-org';
import { writeAuditLog, writeSecurityAuditEvent } from '@/lib/security/audit';
import { autoEnrollStudentInCurrentCourses } from '@/lib/auth/enrollment';
import {
  assertNotLastSuperAdmin,
  assertRoleInstitutionInvariant,
  LastSuperAdminError,
  RoleConstraintError,
} from '@/lib/auth/role-guards';
import {
  assertSafeClerkWriteEnv,
  mirrorUserRoleMetadataToClerk,
  UnsafeClerkEnvironmentError,
} from '@/lib/clerk/safety';
import type { Role } from '@/generated/prisma/enums';

export async function PATCH(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { clerkId: userId } });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const body = await req.json();

    if (user.role !== 'SUPER_ADMIN' && user.onboarded && body.onboarded === false) {
      return NextResponse.json(
        { error: 'Onboarding cannot be reset by the account owner.' },
        { status: 403 }
      );
    }

    // SECURITY (C4): Lock tenant/academic affiliation post-onboarding for non-SUPER_ADMIN,
    // and lock academic progression (year/period) for non-ADMIN/non-SUPER_ADMIN.
    if (user.onboarded && user.role !== 'SUPER_ADMIN') {
      const blockedFields =
        user.role === 'ADMIN'
          ? ['institutionId', 'programmeId', 'branchId']
          : ['institutionId', 'programmeId', 'branchId', 'year', 'period'];
      for (const field of blockedFields) {
        if (body[field] !== undefined) {
          return NextResponse.json(
            { error: `Cannot change ${field} after onboarding. Contact an admin to update your academic profile.` },
            { status: 403 }
          );
        }
      }
    }

    // Only super admins can change user roles
    if (body.role !== undefined && user.role !== 'SUPER_ADMIN') {
      return NextResponse.json(
        { error: 'Only super admins can change user roles.' },
        { status: 403 }
      );
    }

    // Clerk owns identity fields (firstName, lastName, username):
    // Write identity edits to Clerk FIRST and let the Clerk webhook sync them back to Postgres.
    const identityPatch: { firstName?: string; lastName?: string; username?: string } = {};
    if (body.firstName !== undefined) identityPatch.firstName = String(body.firstName ?? '');
    if (body.lastName !== undefined) identityPatch.lastName = String(body.lastName ?? '');
    if (body.username !== undefined) identityPatch.username = String(body.username ?? '');

    if (Object.keys(identityPatch).length > 0) {
      assertSafeClerkWriteEnv({ allowLiveInProduction: process.env.NODE_ENV === 'production' });
      const client = await clerkClient();
      await client.users.updateUser(userId, identityPatch);
    }

    // Build DB-owned update data (role + academic profile live in Postgres)
    const data: Record<string, unknown> = {};
    if (identityPatch.firstName !== undefined || identityPatch.lastName !== undefined) {
      const nextFirst = (identityPatch.firstName ?? user.firstName ?? '').trim();
      const nextLast = (identityPatch.lastName ?? user.lastName ?? '').trim();
      if (identityPatch.firstName !== undefined) data.firstName = nextFirst || null;
      if (identityPatch.lastName !== undefined) data.lastName = nextLast || null;
      const combined = [nextFirst, nextLast].filter(Boolean).join(' ').trim();
      if (combined) data.name = combined;
    }
    if (body.institutionId !== undefined) data.institutionId = body.institutionId || null;
    if (body.programmeId !== undefined) data.programmeId = body.programmeId || null;
    if (body.branchId !== undefined) data.branchId = body.branchId || null;
    if (body.year !== undefined) data.year = body.year;
    if (body.period !== undefined) data.period = body.period;
    if (body.onboarded !== undefined) data.onboarded = body.onboarded;
    if (body.role !== undefined) {
      data.role = body.role;
      if (body.role === 'SUPER_ADMIN') {
        data.institutionId = null;
        data.clerkOrgId = null;
        data.clerkOrgRole = null;
      }
    }

    const nextRole = (data.role ?? user.role) as Role;
    const nextInstitutionId =
      data.institutionId !== undefined ? (data.institutionId as string | null) : user.institutionId;
    const nextOnboarded =
      data.onboarded !== undefined ? Boolean(data.onboarded) : user.onboarded;

    if (data.role !== undefined || data.institutionId !== undefined || data.onboarded !== undefined) {
      assertRoleInstitutionInvariant(nextRole, nextInstitutionId, nextOnboarded);
    }

    // Pairing validation: a supplied programme/branch must belong to the effective
    // institution/programme (prevents corrupt cross-tenant affiliations).
    if (nextInstitutionId) {
      const effectiveProgrammeId = (data.programmeId as string | undefined) ?? user.programmeId;
      if (data.programmeId) {
        const prog = await prisma.programme.findUnique({ where: { id: effectiveProgrammeId! }, select: { institutionId: true } });
        if (!prog || prog.institutionId !== nextInstitutionId) {
          return NextResponse.json({ error: 'Programme does not belong to the selected institution.' }, { status: 400 });
        }
      }
      if (data.branchId) {
        const br = await prisma.branch.findUnique({ where: { id: data.branchId as string }, select: { programmeId: true } });
        if (!br || !effectiveProgrammeId || br.programmeId !== effectiveProgrammeId) {
          return NextResponse.json({ error: 'Branch does not belong to the selected programme.' }, { status: 400 });
        }
      }
    }

    const requestId = req.headers.get('x-request-id');
    const updated = await prisma.$transaction(async (transaction) => {
      if (body.role !== undefined && user.role === 'SUPER_ADMIN' && nextRole !== 'SUPER_ADMIN') {
        await assertNotLastSuperAdmin(transaction, user, 'demote', nextRole);
      }
      const saved = Object.keys(data).length > 0
        ? await transaction.user.update({
            where: { clerkId: userId },
            data,
          })
        : user;
      const auditEvent = {
        actorId: user.id,
        tenantId: saved.institutionId ?? user.institutionId,
        entityType: 'user' as const,
        entityId: saved.id,
        requestId,
      };

      if (body.role !== undefined && body.role !== user.role) {
        await writeSecurityAuditEvent(transaction, {
          ...auditEvent,
          action: 'user.role.changed',
        });
        await writeAuditLog(transaction, {
          actorId: user.id,
          action: 'user.role.changed',
          targetType: 'user',
          targetId: saved.id,
          metadata: {
            previousRole: user.role,
            newRole: saved.role,
            institutionId: saved.institutionId,
          },
        });
      }
      if (Object.keys(identityPatch).length > 0) {
        await writeSecurityAuditEvent(transaction, {
          ...auditEvent,
          action: 'user.profile.updated',
        });
      }
      if (['institutionId', 'programmeId', 'branchId', 'year', 'period']
        .some((field) => body[field] !== undefined)) {
        await writeSecurityAuditEvent(transaction, {
          ...auditEvent,
          action: 'user.academic_profile.changed',
        });
      }
      if (body.onboarded === true && !user.onboarded) {
        await writeSecurityAuditEvent(transaction, {
          ...auditEvent,
          action: 'user.onboarding.completed',
        });
      }

      return saved;
    });

    if (body.role !== undefined || body.institutionId !== undefined) {
      await mirrorUserRoleMetadataToClerk(userId, updated.role, updated.institutionId);
    }

    // If onboarding just completed, add the user to their institution's Clerk organization
    if (body.onboarded === true && body.institutionId && updated.role !== 'SUPER_ADMIN') {
      const inst = await prisma.university.findUnique({
        where: { id: body.institutionId },
        select: { clerkOrgId: true },
      });
      const clerkOrgId = inst?.clerkOrgId ?? null;
      if (!clerkOrgId) {
        console.warn('[Onboarding] Institution has no Clerk organization configured');
      }

      if (clerkOrgId) {
        const appRole = updated.role || 'STUDENT';
        const clerkRole = APP_ROLE_TO_CLERK[appRole] || 'org:member';

        // Fire-and-forget: if Clerk API fails, onboarding still succeeds
        addUserToClerkOrg(userId, clerkOrgId, clerkRole).catch(() => {
          console.error('[Onboarding] Failed to add user to Clerk organization');
        });
      }
    }

    // Auto-enrol students into published courses matching their current institution/programme/year/period
    if (
      updated.role === 'STUDENT' &&
      updated.institutionId &&
      updated.programmeId &&
      (body.onboarded === true ||
        ['institutionId', 'programmeId', 'year', 'period'].some((f) => body[f] !== undefined))
    ) {
      await autoEnrollStudentInCurrentCourses({
        clerkId: userId,
        institutionId: updated.institutionId,
        programmeId: updated.programmeId,
        year: updated.year ?? null,
        period: updated.period ?? null,
      }).catch((err: unknown) => {
        console.error('[Onboarding] Failed to auto-enrol student in courses:', err);
      });
    }

    return NextResponse.json({
      success: true,
      user: {
        ...updated,
        ...identityPatch,
      },
    });
  } catch (err) {
    if (
      err instanceof LastSuperAdminError ||
      err instanceof RoleConstraintError ||
      err instanceof UnsafeClerkEnvironmentError
    ) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('PATCH /api/users/me failed');
    return NextResponse.json(
      { error: 'Failed to update user' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { clerkId: userId },
      include: {
        institution: { select: { name: true } },
        programme: { select: { name: true } },
        branch: { select: { name: true } },
      },
    });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ user });
  } catch {
    console.error('GET /api/users/me failed');
    return NextResponse.json(
      { error: 'Failed to fetch user' },
      { status: 500 }
    );
  }
}
