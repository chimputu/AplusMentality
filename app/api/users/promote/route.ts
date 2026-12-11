import { NextRequest, NextResponse } from 'next/server';
import { requireApiAuth, requireApiRole } from '@/lib/auth/api-auth';
import { checkRoleHierarchy } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Role } from '@/generated/prisma/client';
import { updateUserClerkOrgRole, APP_ROLE_TO_CLERK } from '@/lib/clerk-org';
import { writeAuditLog, writeSecurityAuditEvent } from '@/lib/security/audit';
import {
  assertCanAssignRole,
  assertNotLastSuperAdmin,
  assertRoleInstitutionInvariant,
  LastSuperAdminError,
  RoleAuthorizationError,
  RoleConstraintError,
} from '@/lib/auth/role-guards';
import { mirrorUserRoleMetadataToClerk } from '@/lib/clerk/safety';

// POST - Promote/Demote a single user
export async function POST(req: NextRequest) {
  try {
    // SECURITY: Use API-safe auth — no redirects
    const authResult = await requireApiRole(['ADMIN', 'SUPER_ADMIN']);
    if (authResult instanceof NextResponse) return authResult;
    const adminUser = authResult.user;

    const body = await req.json();
    const { targetUserId, newRole, institutionId: requestedInstitutionId } = body;

    // Validate input
    if (!targetUserId) {
      return NextResponse.json(
        { error: 'Target user ID is required' },
        { status: 400 }
      );
    }

    const validRoles = Object.values(Role);
    if (!newRole || !validRoles.includes(newRole)) {
      return NextResponse.json(
        { error: `Valid role is required. Allowed: ${validRoles.join(', ')}` },
        { status: 400 }
      );
    }

    // Prevent self-role change
    if (targetUserId === adminUser.clerkId) {
      return NextResponse.json(
        { error: 'You cannot change your own role' },
        { status: 403 }
      );
    }

    // Check if target user exists
    const targetUser = await prisma.user.findUnique({
      where: { clerkId: targetUserId },
      include: { institution: { select: { clerkOrgId: true } } },
    });

    if (!targetUser) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Role hierarchy & SUPER_ADMIN-only checks
    assertCanAssignRole(adminUser.role, targetUser.role, newRole);

    // Data isolation (fail closed): ADMIN can only promote users in their own institution,
    // and may never re-tenant a user into another institution.
    if (adminUser.role === 'ADMIN') {
      if (!adminUser.institutionId || !targetUser.institutionId
        || targetUser.institutionId !== adminUser.institutionId) {
        return NextResponse.json(
          { error: 'Unauthorized: You can only manage users in your own university.' },
          { status: 403 }
        );
      }
      if (requestedInstitutionId !== undefined && requestedInstitutionId !== adminUser.institutionId) {
        return NextResponse.json(
          { error: 'Admins can only assign users to their own institution.' },
          { status: 403 }
        );
      }
    }

    const nextInstitutionId =
      newRole === 'SUPER_ADMIN'
        ? null
        : (requestedInstitutionId !== undefined ? requestedInstitutionId : targetUser.institutionId);
    assertRoleInstitutionInvariant(newRole, nextInstitutionId, true);

    // Update user role in DB
    const updatedUser = await prisma.$transaction(async (transaction) => {
      await assertNotLastSuperAdmin(transaction, targetUser, 'demote', newRole);

      const updated = await transaction.user.update({
        where: { clerkId: targetUserId },
        data: {
          role: newRole,
          ...(newRole === 'SUPER_ADMIN'
            ? { institutionId: null, clerkOrgId: null, clerkOrgRole: null }
            : requestedInstitutionId !== undefined
              ? { institutionId: nextInstitutionId }
              : {}),
        },
      });

      await writeSecurityAuditEvent(transaction, {
        actorId: adminUser.id,
        tenantId: updated.institutionId ?? adminUser.institutionId,
        action: 'user.role.changed',
        entityType: 'user',
        entityId: targetUser.id,
        requestId: req.headers.get('x-request-id'),
      });
      await writeAuditLog(transaction, {
        actorId: adminUser.id,
        action: 'user.role.changed',
        targetType: 'user',
        targetId: targetUser.id,
        metadata: {
          previousRole: targetUser.role,
          newRole: updated.role,
          institutionId: updated.institutionId,
        },
      });

      return updated;
    });

    // Mirror authoritative DB role & institutionId into Clerk publicMetadata
    await mirrorUserRoleMetadataToClerk(updatedUser.clerkId, updatedUser.role, updatedUser.institutionId);

    // Sync non-SUPER_ADMIN role change to Clerk org membership for display consistency
    const clerkOrgRole = APP_ROLE_TO_CLERK[newRole];
    if (newRole !== 'SUPER_ADMIN' && clerkOrgRole && targetUser.clerkId) {
      if (targetUser.institution?.clerkOrgId) {
        await updateUserClerkOrgRole(targetUser.clerkId, targetUser.institution.clerkOrgId, clerkOrgRole)
          .catch(() => console.error('[Promote] Failed to sync role to Clerk'));
      }
      const activeOrgId = targetUser.clerkOrgId;
      if (activeOrgId && activeOrgId !== targetUser.institution?.clerkOrgId) {
        await updateUserClerkOrgRole(targetUser.clerkId, activeOrgId, clerkOrgRole)
          .catch(() => console.error('[Promote] Failed to sync role to Clerk (active org)'));
      }
    }

    const action = `role changed to ${newRole}`;

    return NextResponse.json({
      success: true,
      message: `User ${updatedUser.name || 'Unknown'} has been ${action}`,
      user: {
        id: updatedUser.id,
        clerkId: updatedUser.clerkId,
        email: updatedUser.email,
        name: updatedUser.name,
        role: updatedUser.role,
      },
    });
  } catch (err) {
    if (
      err instanceof LastSuperAdminError ||
      err instanceof RoleAuthorizationError ||
      err instanceof RoleConstraintError
    ) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('Promotion request failed');
    return NextResponse.json(
      { error: 'Failed to update user role' },
      { status: 500 }
    );
  }
}