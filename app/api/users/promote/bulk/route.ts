import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, checkRoleHierarchy } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Role } from '@/generated/prisma/client';
import { updateUserClerkOrgRole, APP_ROLE_TO_CLERK } from '@/lib/clerk-org';
import { writeAuditLog, writeSecurityAuditEvent } from '@/lib/security/audit';
import { assertRoleInstitutionInvariant, RoleConstraintError } from '@/lib/auth/role-guards';
import { mirrorUserRoleMetadataToClerk } from '@/lib/clerk/safety';
import { z } from 'zod';

const bulkPromotionSchema = z.object({
  userIds: z.array(z.string().trim().min(1)).min(1).max(100)
    .refine((userIds) => new Set(userIds).size === userIds.length, 'Duplicate user IDs are not allowed.'),
  newRole: z.nativeEnum(Role),
}).strict();

class PromotionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

// POST - Bulk promote/demote users
export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
    if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    const parsed = bulkPromotionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid user IDs or role' }, { status: 400 });
    }
    const { userIds, newRole } = parsed.data;
    if (auth.role === 'ADMIN' && !auth.user.institutionId) {
      return NextResponse.json({ error: 'Institution scope required' }, { status: 403 });
    }

    const updatedUsers = await prisma.$transaction(async (tx) => {
      const requester = await tx.user.findUnique({
        where: { clerkId: auth.userId },
        select: { id: true, role: true, institutionId: true },
      });
      if (!requester || requester.role !== auth.role) {
        throw new PromotionError('Administrator authorization changed. Retry the request.', 403);
      }
      if (requester.role === 'ADMIN' && !requester.institutionId) {
        throw new PromotionError('Institution scope required', 403);
      }
      if (requester.role === 'ADMIN' && userIds.includes(auth.userId)) {
        throw new PromotionError('Administrators cannot change their own role.', 403);
      }

      const targets = await tx.user.findMany({
        where: { clerkId: { in: userIds } },
        select: {
          id: true,
          clerkId: true,
          role: true,
          institutionId: true,
        },
      });
      if (targets.length !== userIds.length) {
        throw new PromotionError('One or more users were not found.', 404);
      }

      for (const target of targets) {
        if (requester.role === 'ADMIN' && target.institutionId !== requester.institutionId) {
          throw new PromotionError('You can only manage users in your own institution.', 403);
        }
        const hierarchy = checkRoleHierarchy(requester.role, target.role, newRole);
        if (!hierarchy.allowed) throw new PromotionError(hierarchy.reason || 'Role change is not allowed.', 403);

        const nextInstitutionId = newRole === 'SUPER_ADMIN' ? null : target.institutionId;
        try {
          assertRoleInstitutionInvariant(newRole, nextInstitutionId, true);
        } catch (err) {
          if (err instanceof RoleConstraintError) {
            throw new PromotionError(err.message, 400);
          }
          throw err;
        }
      }

      // Block bulk demotion of all remaining SUPER_ADMIN accounts
      if (newRole !== 'SUPER_ADMIN') {
        const superAdminsInBatch = targets.filter((t) => t.role === 'SUPER_ADMIN').length;
        if (superAdminsInBatch > 0) {
          const totalSuperAdmins = await tx.user.count({
            where: {
              role: 'SUPER_ADMIN',
              NOT: { clerkId: { startsWith: 'deleted_' } },
            },
          });
          if (totalSuperAdmins - superAdminsInBatch < 1) {
            throw new PromotionError(
              'Cannot demote the last active SUPER_ADMIN account.',
              409,
            );
          }
        }
      }

      const updated = await tx.user.updateMany({
        where: { clerkId: { in: userIds } },
        data: {
          role: newRole,
          ...(newRole === 'SUPER_ADMIN'
            ? { institutionId: null, clerkOrgId: null, clerkOrgRole: null }
            : {}),
        },
      });
      if (updated.count !== userIds.length) {
        throw new PromotionError('User set changed during role update. Retry the request.', 409);
      }

      for (const target of targets) {
        if (target.role === newRole) continue;
        await writeSecurityAuditEvent(tx, {
          actorId: auth.user.id,
          tenantId: target.institutionId ?? requester.institutionId,
          action: 'user.role.changed',
          entityType: 'user',
          entityId: target.id,
          requestId: req.headers.get('x-request-id'),
        });
        await writeAuditLog(tx, {
          actorId: auth.user.id,
          action: 'user.role.changed',
          targetType: 'user',
          targetId: target.id,
          metadata: {
            previousRole: target.role,
            newRole,
            institutionId: newRole === 'SUPER_ADMIN' ? null : target.institutionId,
            bulk: true,
          },
        });
      }

      return tx.user.findMany({
        where: { clerkId: { in: userIds } },
        include: { institution: { select: { clerkOrgId: true } } },
      });
    }, { isolationLevel: 'Serializable' });

    const clerkOrgRole = APP_ROLE_TO_CLERK[newRole];
    await Promise.all(updatedUsers.map(async (user) => {
      if (!user.clerkId) return;
      await mirrorUserRoleMetadataToClerk(user.clerkId, user.role, user.institutionId);
      if (newRole === 'SUPER_ADMIN') return;
      const orgIds = new Set([user.institution?.clerkOrgId, user.clerkOrgId].filter(Boolean));
      await Promise.all([...orgIds].map((orgId) =>
        updateUserClerkOrgRole(user.clerkId, orgId!, clerkOrgRole)
          .catch(() => console.error('[BulkPromote] Failed to sync role to Clerk'))
      ));
    }));

    return NextResponse.json({
      success: true,
      message: `${updatedUsers.length} users role changed to ${newRole}`,
      users: updatedUsers.map((u) => ({
        id: u.id,
        clerkId: u.clerkId,
        email: u.email,
        name: u.name,
        role: u.role,
      })),
    });
  } catch (error: unknown) {
    if (error instanceof PromotionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Bulk promotion failed');
    return NextResponse.json(
      { error: 'Failed to bulk update user roles' },
      { status: 500 }
    );
  }
}