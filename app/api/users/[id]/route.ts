import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, checkRoleHierarchy } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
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
import type { Role } from '@/generated/prisma/enums';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }  // ✅ Promise
) {
  try {
    const { userId, role } = await requireAuth();
    const { id } = await params;  // ✅ Await

    const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';
    if (!isAdmin && id !== userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      );
    }

    // Data isolation: University admins can only view users in their own institution
    if (role === 'ADMIN') {
      const targetUser = await prisma.user.findUnique({
        where: { clerkId: id },
        select: { institutionId: true, role: true },
      });
      const adminUser = await prisma.user.findUnique({
        where: { clerkId: userId },
        select: { institutionId: true },
      });
      // Fail closed: an ADMIN without an institution (or a target without one) is not in-scope.
      if (!adminUser?.institutionId || !targetUser?.institutionId
        || targetUser.institutionId !== adminUser.institutionId) {
        return NextResponse.json(
          { error: 'Unauthorized: You can only manage users in your own university.' },
          { status: 403 }
        );
      }
      // Role hierarchy: ADMIN cannot view SUPER_ADMIN or peer ADMIN
      if (targetUser && (targetUser.role === 'SUPER_ADMIN' || targetUser.role === 'ADMIN')) {
        return NextResponse.json(
          { error: 'Unauthorized: You do not have permission to view this user.' },
          { status: 403 }
        );
      }
    }

    const user = await prisma.user.findUnique({
      where: { clerkId: id },
      select: {
        id: true,
        clerkId: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(user);
  } catch {
    console.error('Error fetching user');
    return NextResponse.json(
      { error: 'Failed to fetch user' },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }  // ✅ Promise
) {
  try {
    const { userId, role } = await requireAuth();
    const { id } = await params;  // ✅ Await
    const body = await req.json();

    const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN';
    if (body.role && !isAdmin) {
      return NextResponse.json(
        { error: 'Only admins can change roles' },
        { status: 403 }
      );
    }

    if (!isAdmin && id !== userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      );
    }

    const [targetUser, actorUser] = await Promise.all([
      prisma.user.findUnique({
        where: { clerkId: id },
        select: { id: true, role: true, institutionId: true, onboarded: true, programmeId: true, branchId: true, year: true, period: true },
      }),
      prisma.user.findUnique({
        where: { clerkId: userId },
        select: { id: true, institutionId: true },
      }),
    ]);
    if (!targetUser || !actorUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const TENANT_FIELDS = ['institutionId', 'facultyId', 'programmeId', 'branchId'] as const;
    const touchesTenantFields = TENANT_FIELDS.some((f) => body[f] !== undefined);

    // SECURITY: tenant affiliation is not self-service mutable (mirrors /api/users/me F-07 fix).
    // Non-admins may never change it; ADMINs may only assign their own institution;
    // only SUPER_ADMIN may move a user across institutions.
    if (touchesTenantFields && !isAdmin) {
      return NextResponse.json(
        { error: 'Institution, faculty, programme and branch can only be changed by an admin.' },
        { status: 403 }
      );
    }
    if (touchesTenantFields && role === 'ADMIN') {
      if (!actorUser.institutionId) {
        return NextResponse.json({ error: 'Admin must be assigned to an institution.' }, { status: 403 });
      }
      if (body.institutionId !== undefined && body.institutionId !== actorUser.institutionId) {
        return NextResponse.json(
          { error: 'Admins can only assign users to their own institution.' },
          { status: 403 }
        );
      }
    }

    // Data isolation: University admins can only edit users in their own institution (fail closed)
    if (role === 'ADMIN') {
      if (!actorUser.institutionId || !targetUser.institutionId
        || targetUser.institutionId !== actorUser.institutionId) {
        return NextResponse.json(
          { error: 'Unauthorized: You can only manage users in your own university.' },
          { status: 403 }
        );
      }
      // Role hierarchy: ADMIN cannot modify SUPER_ADMIN or peer ADMIN (even without role change)
      if (targetUser.role === 'SUPER_ADMIN' || targetUser.role === 'ADMIN') {
        return NextResponse.json(
          { error: 'Unauthorized: You do not have permission to manage this user.' },
          { status: 403 }
        );
      }
    }

    // Role hierarchy & SUPER_ADMIN checks
    const nextRole = (body.role ?? targetUser.role) as Role;
    if (body.role) {
      assertCanAssignRole(role, targetUser.role, nextRole);
    }

    const updateData: { role?: Role; name?: string; email?: string; institutionId?: string | null; programmeId?: string | null; branchId?: string | null; year?: number | null; period?: string | null; [key: string]: unknown } = {};
    if (body.name !== undefined) updateData.name = body.name;
    if (body.role !== undefined) updateData.role = nextRole;

    // Academic profile fields
    if (body.institutionId !== undefined) updateData.institutionId = body.institutionId || null;
    if (nextRole === 'SUPER_ADMIN') {
      updateData.institutionId = null;
      updateData.clerkOrgId = null;
      updateData.clerkOrgRole = null;
    }
    // NOTE: User has no facultyId column — faculty is derived via programme; never write it.
    if (body.programmeId !== undefined) updateData.programmeId = body.programmeId || null;
    if (body.branchId !== undefined) updateData.branchId = body.branchId || null;
    if (body.year !== undefined) updateData.year = body.year ?? null;
    if (body.period !== undefined) updateData.period = body.period || null;

    const effectiveInstitutionId =
      updateData.institutionId !== undefined ? updateData.institutionId : targetUser.institutionId;
    if (body.role !== undefined || body.institutionId !== undefined) {
      assertRoleInstitutionInvariant(nextRole, effectiveInstitutionId, true);
    }

    // Pairing validation: programme/branch/faculty must belong to the effective institution/programme.
    const effectiveProgrammeId =
      updateData.programmeId !== undefined ? updateData.programmeId : targetUser.programmeId;
    if (effectiveInstitutionId) {
      if (effectiveProgrammeId) {
        const prog = await prisma.programme.findUnique({ where: { id: effectiveProgrammeId }, select: { institutionId: true } });
        if (!prog || prog.institutionId !== effectiveInstitutionId) {
          return NextResponse.json({ error: 'Programme does not belong to the selected institution.' }, { status: 400 });
        }
      }
      const effectiveBranchId = updateData.branchId !== undefined ? updateData.branchId : targetUser.branchId;
      if (effectiveBranchId) {
        const br = await prisma.branch.findUnique({ where: { id: effectiveBranchId }, select: { programmeId: true } });
        if (!br || !effectiveProgrammeId || br.programmeId !== effectiveProgrammeId) {
          return NextResponse.json({ error: 'Branch does not belong to the selected programme.' }, { status: 400 });
        }
      }
    }

    const requestId = req.headers.get('x-request-id');
    const user = await prisma.$transaction(async (transaction) => {
      if (body.role && targetUser.role === 'SUPER_ADMIN' && nextRole !== 'SUPER_ADMIN') {
        await assertNotLastSuperAdmin(transaction, targetUser, 'demote', nextRole);
      }
      const updated = await transaction.user.update({
        where: { clerkId: id },
        data: updateData,
        include: {
          institution: { select: { clerkOrgId: true } },
        },
      });

      const auditEvent = {
        actorId: actorUser.id,
        tenantId: updated.institutionId ?? actorUser.institutionId,
        entityType: 'user' as const,
        entityId: updated.id,
        requestId,
      };
      if (body.role && targetUser.role !== updated.role) {
        await writeSecurityAuditEvent(transaction, {
          ...auditEvent,
          action: 'user.role.changed',
        });
        await writeAuditLog(transaction, {
          actorId: actorUser.id,
          action: 'user.role.changed',
          targetType: 'user',
          targetId: updated.id,
          metadata: {
            previousRole: targetUser.role,
            newRole: updated.role,
            institutionId: updated.institutionId,
          },
        });
      }
      if (body.name !== undefined) {
        await writeSecurityAuditEvent(transaction, {
          ...auditEvent,
          action: 'user.profile.updated',
        });
      }
      if (['institutionId', 'facultyId', 'programmeId', 'branchId', 'year', 'period']
        .some((field) => body[field] !== undefined)) {
        await writeSecurityAuditEvent(transaction, {
          ...auditEvent,
          action: 'user.academic_profile.changed',
        });
      }

      return updated;
    });

    // Mirror authoritative DB role & institutionId to Clerk publicMetadata
    if (body.role || body.institutionId !== undefined) {
      await mirrorUserRoleMetadataToClerk(user.clerkId, user.role, user.institutionId);
    }

    // If non-SUPER_ADMIN role changed, sync to Clerk org membership for display consistency
    if (body.role && body.role !== 'SUPER_ADMIN') {
      const clerkOrgRole = APP_ROLE_TO_CLERK[body.role];
      if (clerkOrgRole && user.clerkId) {
        // Try to sync via the user's institution org
        if (user.institution?.clerkOrgId) {
          await updateUserClerkOrgRole(user.clerkId, user.institution.clerkOrgId, clerkOrgRole)
            .catch(() => console.error('[API] Failed to sync role to Clerk'));
        }
        // Also check active clerkOrgId on the user
        const activeOrgId = user.clerkOrgId;
        if (activeOrgId && activeOrgId !== user.institution?.clerkOrgId) {
          await updateUserClerkOrgRole(user.clerkId, activeOrgId, clerkOrgRole)
            .catch(() => console.error('[API] Failed to sync role to Clerk (active org)'));
        }
      }
    }

    // Strip institution from response
    const { institution, ...userResponse } = user;

    return NextResponse.json({
      success: true,
      message: 'User updated successfully',
      user: userResponse,
    });
  } catch (err) {
    if (
      err instanceof LastSuperAdminError ||
      err instanceof RoleAuthorizationError ||
      err instanceof RoleConstraintError
    ) {
      return NextResponse.json({ error: (err instanceof Error ? err.message : String(err)) }, { status: err.status });
    }
    console.error('Error updating user');
    return NextResponse.json(
      { error: 'Failed to update user' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }  // ✅ Promise
) {
  try {
    const { userId, role } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
    const { id } = await params;  // ✅ Await

    const [targetUser, actorUser] = await Promise.all([
      prisma.user.findUnique({
        where: { clerkId: id },
        select: { id: true, institutionId: true, role: true },
      }),
      prisma.user.findUnique({
        where: { clerkId: userId },
        select: { id: true, institutionId: true },
      }),
    ]);
    if (!targetUser || !actorUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Data isolation: University admins can only delete users in their own institution (fail closed)
    if (role === 'ADMIN') {
      if (!actorUser.institutionId || !targetUser.institutionId
        || targetUser.institutionId !== actorUser.institutionId) {
        return NextResponse.json(
          { error: 'Unauthorized: You can only manage users in your own university.' },
          { status: 403 }
        );
      }
      // Role hierarchy check: prevent Admins from deleting peers or higher-privilege users
      const hierarchyCheck = checkRoleHierarchy(role, targetUser.role, targetUser.role);
      if (!hierarchyCheck.allowed) {
        return NextResponse.json(
          { error: hierarchyCheck.reason },
          { status: 403 }
        );
      }
    }

    await prisma.$transaction(async (transaction) => {
      await assertNotLastSuperAdmin(transaction, targetUser, 'delete');
      await transaction.user.delete({ where: { clerkId: id } });
      await writeSecurityAuditEvent(transaction, {
        actorId: actorUser.id,
        tenantId: targetUser.institutionId,
        action: 'user.deleted',
        entityType: 'user',
        entityId: targetUser.id,
        requestId: req.headers.get('x-request-id'),
      });
      await writeAuditLog(transaction, {
        actorId: actorUser.id,
        action: 'user.deleted',
        targetType: 'user',
        targetId: targetUser.id,
        metadata: { clerkId: id, role: targetUser.role, institutionId: targetUser.institutionId },
      });
    });

    return NextResponse.json({ message: 'User deleted successfully' });
  } catch (err) {
    if (err instanceof LastSuperAdminError) {
      return NextResponse.json({ error: (err instanceof Error ? err.message : String(err)) }, { status: err.status });
    }
    console.error('Error deleting user');
    return NextResponse.json(
      { error: 'Failed to delete user' },
      { status: 500 }
    );
  }
}