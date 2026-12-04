import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { writeSecurityAuditEvent } from '@/lib/security/audit';

// GET — single tutor
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (admin.role === 'ADMIN' && !admin.user.institutionId) {
    return NextResponse.json({ error: 'Institution scope required' }, { status: 403 });
  }

  try {
    const tutor = await prisma.tutor.findFirst({
      where: {
        id,
        ...(admin.role === 'ADMIN' && { institutionId: admin.user.institutionId! }),
      },
      include: {
        institution: { select: { name: true } },
        programme: { select: { name: true, shortName: true } },
        branch: { select: { name: true } },
        specialties: { include: { course: { select: { code: true, title: true } } } },
        requests: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });

    if (!tutor) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    return NextResponse.json(tutor);
  } catch {
    console.error('Failed to get tutor');
    return NextResponse.json({ error: 'Failed to get tutor' }, { status: 500 });
  }
}

// PUT — update tutor
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (admin.role === 'ADMIN' && !admin.user.institutionId) {
    return NextResponse.json({ error: 'Institution scope required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const institutionId = admin.role === 'ADMIN' ? admin.user.institutionId! : body.institutionId || body.universityId;
    const where = {
      id,
      ...(admin.role === 'ADMIN' && { institutionId: admin.user.institutionId! }),
    };
    const existingTutor = await prisma.tutor.findFirst({
      where,
      select: { programmeId: true, branchId: true },
    });
    if (!existingTutor) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (admin.role === 'ADMIN') {
      const requestedInstitutionId = body.institutionId !== undefined ? body.institutionId : body.universityId;
      if (requestedInstitutionId !== undefined && requestedInstitutionId !== admin.user.institutionId) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403 });
      }

      const programmeId = body.programmeId !== undefined ? body.programmeId : existingTutor.programmeId;
      if (programmeId) {
        const programme = await prisma.programme.findFirst({
          where: { id: programmeId, institutionId: admin.user.institutionId! },
          select: { id: true },
        });
        if (!programme) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
      }

      const branchId = body.branchId !== undefined ? body.branchId : existingTutor.branchId;
      if (branchId) {
        const branch = await prisma.branch.findFirst({
          where: {
            id: branchId,
            ...(programmeId && { programmeId }),
            programme: { institutionId: admin.user.institutionId! },
          },
          select: { id: true },
        });
        if (!branch) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
      }
    }

    const tutor = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.tutor.update({
        where,
        data: {
          fullName: body.fullName,
          email: body.email,
          phone: body.phone,
          bio: body.bio,
          institutionId,
          programmeId: body.programmeId,
          branchId: body.branchId,
          yearsExperience: body.yearsExperience,
          availability: body.availability,
          mode: body.mode,
          isVerified: body.isVerified,
          isActive: body.isActive,
        },
        include: {
          specialties: { include: { course: { select: { code: true, title: true } } } },
        },
      });

      const requestId = req.headers.get('x-request-id');
      await writeSecurityAuditEvent(transaction, {
        actorId: admin.user.id,
        tenantId: institutionId ?? admin.user.institutionId,
        action: 'tutor.updated',
        entityType: 'tutor',
        entityId: updated.id,
        requestId,
      });
      if (typeof body.isVerified === 'boolean') {
        await writeSecurityAuditEvent(transaction, {
          actorId: admin.user.id,
          tenantId: institutionId ?? admin.user.institutionId,
          action: body.isVerified ? 'tutor.verification.enabled' : 'tutor.verification.disabled',
          entityType: 'tutor',
          entityId: updated.id,
          requestId,
        });
      }
      if (typeof body.isActive === 'boolean') {
        await writeSecurityAuditEvent(transaction, {
          actorId: admin.user.id,
          tenantId: institutionId ?? admin.user.institutionId,
          action: body.isActive ? 'tutor.status.enabled' : 'tutor.status.disabled',
          entityType: 'tutor',
          entityId: updated.id,
          requestId,
        });
      }

      return updated;
    });

    return NextResponse.json(tutor);
  } catch (err: unknown) {
    console.error('Failed to update tutor');
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2025') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Failed to update tutor' }, { status: 500 });
  }
}

// DELETE — delete tutor
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (admin.role === 'ADMIN' && !admin.user.institutionId) {
    return NextResponse.json({ error: 'Institution scope required' }, { status: 403 });
  }

  try {
    const requestId = req.headers.get('x-request-id');
    const deleted = await prisma.$transaction(async (transaction) => {
      const result = await transaction.tutor.deleteMany({
        where: {
          id,
          ...(admin.role === 'ADMIN' && { institutionId: admin.user.institutionId! }),
        },
      });
      if (result.count === 0) return false;

      await writeSecurityAuditEvent(transaction, {
        actorId: admin.user.id,
        tenantId: admin.user.institutionId,
        action: 'tutor.deleted',
        entityType: 'tutor',
        entityId: id,
        requestId,
      });

      return true;
    });
    if (!deleted) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error('Failed to delete tutor');
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P2025') {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Failed to delete tutor' }, { status: 500 });
  }
}
