import { NextRequest, NextResponse } from 'next/server';
import { requireApiRole } from '@/lib/auth/api-auth';
import { prisma } from '@/lib/prisma';
import { updateUserClerkOrgRole, APP_ROLE_TO_CLERK } from '@/lib/clerk-org';
import { writeSecurityAuditEvent } from '@/lib/security/audit';

// POST - Sync a user's Prisma role to their Clerk org membership
export async function POST(req: NextRequest) {
  try {
    // SECURITY: Use API-safe auth — no redirects
    const authResult = await requireApiRole(['ADMIN', 'SUPER_ADMIN']);
    if (authResult instanceof NextResponse) return authResult;
    const adminUser = authResult.user;

    const body = await req.json();
    const { userId: targetClerkId } = body;

    if (!targetClerkId) {
      return NextResponse.json(
        { error: 'userId is required' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { clerkId: targetClerkId },
      include: {
        institution: { select: { clerkOrgId: true } },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // SECURITY: ADMIN can only sync users in their own institution (fail closed)
    if (adminUser.role === 'ADMIN') {
      const targetInstId = user.institutionId;
      if (!adminUser.institutionId || !targetInstId || targetInstId !== adminUser.institutionId) {
        return NextResponse.json(
          { error: 'Can only sync users in your institution' },
          { status: 403 }
        );
      }
    }

    const clerkOrgRole = APP_ROLE_TO_CLERK[user.role];
    if (!clerkOrgRole) {
      return NextResponse.json(
        { error: `No Clerk role mapping for ${user.role}` },
        { status: 400 }
      );
    }

    const syncedOrgIds: string[] = [];

    // Sync to institution org
    if (user.institution?.clerkOrgId) {
      const result = await updateUserClerkOrgRole(
        user.clerkId,
        user.institution.clerkOrgId,
        clerkOrgRole,
      );
      if (result.success) syncedOrgIds.push(user.institution.clerkOrgId);
    }

    // Sync to user's active org if different
    const activeOrgId = user.clerkOrgId;
    if (activeOrgId && activeOrgId !== user.institution?.clerkOrgId) {
      const result = await updateUserClerkOrgRole(user.clerkId, activeOrgId, clerkOrgRole);
      if (result.success) syncedOrgIds.push(activeOrgId);
    }

    if (syncedOrgIds.length > 0) {
      await prisma.$transaction(async (transaction) => {
        for (const clerkOrgId of syncedOrgIds) {
          await writeSecurityAuditEvent(transaction, {
            actorId: adminUser.id,
            tenantId: user.institutionId,
            action: 'user.organization_membership.updated',
            entityType: 'organization_membership',
            entityId: `${user.id}:${clerkOrgId}`,
            requestId: req.headers.get('x-request-id'),
          });
        }
      });
    }

    return NextResponse.json({
      success: true,
      role: user.role,
      synced: syncedOrgIds.length > 0,
    });
  } catch {
    console.error('Sync role failed');
    return NextResponse.json(
      { error: 'Failed to sync role' },
      { status: 500 }
    );
  }
}
