import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { mirrorUserRoleMetadataToClerk } from '@/lib/clerk/safety';

// GET: Admin fetches all change requests with filters
export async function GET(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminUser = await prisma.user.findUnique({ where: { clerkId: userId } });
    if (!adminUser || (adminUser.role !== 'ADMIN' && adminUser.role !== 'SUPER_ADMIN')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');

    const scopedInstitutionId = assertTenantScope(adminUser);
    const where: Record<string, unknown> = {};
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (scopedInstitutionId) {
      where.currentInstitutionId = scopedInstitutionId;
    }

    const requests = await prisma.institutionChangeRequest.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            institutionId: true,
            programmeId: true,
            year: true,
            period: true,
          },
        },
        currentInstitution: { select: { id: true, name: true, shortName: true } },
        newInstitution: { select: { id: true, name: true, shortName: true } },
        newProgramme: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ requests });
  } catch {
    console.error('GET /api/institution-change-request/admin failed');
    return NextResponse.json(
      { error: 'Failed to fetch change requests' },
      { status: 500 }
    );
  }
}

// PATCH: Admin approves or rejects a change request
export async function PATCH(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminUser = await prisma.user.findUnique({ where: { clerkId: userId } });
    if (!adminUser || (adminUser.role !== 'ADMIN' && adminUser.role !== 'SUPER_ADMIN')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const { requestId, status: newStatus, adminNotes } = body;

    if (!requestId || !newStatus) {
      return NextResponse.json({ error: 'Request ID and status are required' }, { status: 400 });
    }

    if (!['APPROVED', 'REJECTED'].includes(newStatus)) {
      return NextResponse.json({ error: 'Status must be APPROVED or REJECTED' }, { status: 400 });
    }

    const request = await prisma.institutionChangeRequest.findUnique({
      where: { id: requestId },
      include: {
        user: true,
        newInstitution: { select: { id: true, name: true, shortName: true } },
        newProgramme: { select: { id: true, name: true } },
      },
    });

    if (!request) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }

    if (request.status !== 'PENDING') {
      return NextResponse.json({ error: `Request has already been ${request.status.toLowerCase()}` }, { status: 409 });
    }

    // SECURITY (C4): Only SUPER_ADMIN can approve cross-institution transfers;
    // tenant ADMINs are strictly scoped to their own institution.
    const isCrossInstitutionTransfer = request.newInstitutionId !== request.currentInstitutionId;
    if (adminUser.role !== 'SUPER_ADMIN') {
      assertTenantScope(adminUser, request.currentInstitutionId);
      if (isCrossInstitutionTransfer && newStatus === 'APPROVED') {
        return NextResponse.json(
          { error: 'Forbidden: Only SUPER_ADMIN can approve cross-institution transfers.' },
          { status: 403 }
        );
      }
    }

    const updatedRequest = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.institutionChangeRequest.update({
        where: { id: requestId },
        data: {
          status: newStatus,
          adminNotes,
          reviewedBy: adminUser.id,
          reviewedAt: new Date(),
        },
      });

      if (newStatus === 'APPROVED') {
        const updateData: Record<string, unknown> = {};
        if (request.newInstitutionId) updateData.institutionId = request.newInstitutionId;
        if (request.newProgrammeId) updateData.programmeId = request.newProgrammeId;
        if (request.newYear !== null && request.newYear !== undefined) updateData.year = request.newYear;
        if (request.newPeriod) updateData.period = request.newPeriod;

        await transaction.user.update({
          where: { id: request.userId },
          data: updateData,
        });
      }

      await writeSecurityAuditEvent(transaction, {
        actorId: adminUser.id,
        tenantId: adminUser.institutionId ?? request.currentInstitutionId,
        action: newStatus === 'APPROVED'
          ? 'institution_change.approved'
          : 'institution_change.rejected',
        entityType: 'institution_change',
        entityId: requestId,
        requestId: req.headers.get('x-request-id'),
      });

      return updated;
    });

    // Mirror the approved institution change into Clerk publicMetadata
    if (newStatus === 'APPROVED' && request.newInstitutionId) {
      const targetUser = await prisma.user.findUnique({
        where: { id: request.userId },
        select: { clerkId: true, role: true, institutionId: true },
      });
      if (targetUser) {
        await mirrorUserRoleMetadataToClerk(
          targetUser.clerkId,
          targetUser.role,
          targetUser.institutionId
        );
      }
    }

    // Create a notification for the student
    try {
      const notificationTitle = newStatus === 'APPROVED'
        ? 'Institution Change Approved'
        : 'Institution Change Rejected';
      const notificationDescription = newStatus === 'APPROVED'
        ? `Your request to change to ${request.newInstitution?.name || 'the new institution'} has been approved.`
        : `Your institution change request has been rejected. ${adminNotes ? `Admin notes: ${adminNotes}` : 'Contact an admin for more details.'}`;

      await prisma.notification.create({
        data: {
          userId: request.userId,
          type: 'INSTITUTION_CHANGE',
          title: notificationTitle,
          description: notificationDescription,
          isRead: false,
        },
      });
    } catch {
      console.error('Failed to create notification');
      // Don't fail the whole operation if notification fails
    }

    return NextResponse.json({ success: true, request: updatedRequest });
  } catch {
    console.error('PATCH /api/institution-change-request/admin failed');
    return NextResponse.json(
      { error: 'Failed to update change request' },
      { status: 500 }
    );
  }
}
