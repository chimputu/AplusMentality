import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { writeSecurityAuditEvent } from '@/lib/security/audit';

// GET — list all tutors (admin only)
export async function GET(req: NextRequest) {
  const admin = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (admin.role === 'ADMIN' && !admin.user.institutionId) {
    return NextResponse.json({ error: 'Institution scope required' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const universityId = searchParams.get('universityId');
  const active = searchParams.get('active');
  if (admin.role === 'ADMIN' && universityId && universityId !== admin.user.institutionId) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  }

  try {
    const tutors = await prisma.tutor.findMany({
      where: {
        ...(admin.role === 'ADMIN'
          ? { institutionId: admin.user.institutionId! }
          : universityId && { institutionId: universityId }),
        ...(active !== null && { isActive: active === 'true' }),
      },
      include: {
        institution: { select: { name: true } },
        programme: { select: { name: true, shortName: true } },
        specialties: {
          include: { course: { select: { code: true, title: true } } },
        },
        _count: { select: { requests: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ data: tutors, count: tutors.length });
  } catch {
    console.error('Failed to list tutors');
    return NextResponse.json({ error: 'Failed to list tutors', data: [], count: 0 }, { status: 500 });
  }
}

// POST — create a tutor (admin only)
export async function POST(req: NextRequest) {
  const admin = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (admin.role === 'ADMIN' && !admin.user.institutionId) {
    return NextResponse.json({ error: 'Institution scope required' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const {
      fullName,
      email,
      phone,
      bio,
      institutionId: universityId,
      programmeId,
      branchId,
      yearsExperience,
      availability,
      mode,
      isVerified,
      isActive,
      specialties,
    } = body;

    if (admin.role === 'ADMIN' && universityId && universityId !== admin.user.institutionId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    const tutorInstitutionId = admin.role === 'ADMIN' ? admin.user.institutionId! : universityId;

    if (admin.role === 'ADMIN' && programmeId) {
      const programme = await prisma.programme.findFirst({
        where: { id: programmeId, institutionId: tutorInstitutionId },
        select: { id: true },
      });
      if (!programme) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    if (admin.role === 'ADMIN' && branchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: branchId, programme: { institutionId: tutorInstitutionId } },
        select: { id: true },
      });
      if (!branch) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    if (admin.role === 'ADMIN' && specialties) {
      if (!Array.isArray(specialties)) {
        return NextResponse.json({ error: 'Invalid specialties' }, { status: 400 });
      }
      const courseIds = specialties.map((specialty: { courseId?: unknown }) => specialty.courseId);
      if (courseIds.some((courseId: unknown) => typeof courseId !== 'string')) {
        return NextResponse.json({ error: 'Invalid specialties' }, { status: 400 });
      }
      const scopedCourses = await prisma.course.findMany({
        where: { id: { in: courseIds as string[] }, programme: { institutionId: tutorInstitutionId } },
        select: { id: true },
      });
      if (scopedCourses.length !== new Set(courseIds).size) {
        return NextResponse.json({ error: 'Access denied' }, { status: 403 });
      }
    }

    if (!fullName || !email) {
      return NextResponse.json({ error: 'Name and email are required' }, { status: 400 });
    }

    const requestId = req.headers.get('x-request-id');
    const tutor = await prisma.$transaction(async (transaction) => {
      const created = await transaction.tutor.create({
        data: {
          fullName,
          email,
          phone,
          bio,
          institutionId: tutorInstitutionId,
          programmeId,
          branchId,
          yearsExperience: yearsExperience || 0,
          availability,
          mode: mode || 'online',
          isVerified: isVerified || false,
          isActive: isActive !== undefined ? isActive : true,
          specialties: specialties
            ? {
                create: specialties.map((s: { courseId: string; personalEnabled?: boolean; personalRate?: string | null; groupEnabled?: boolean; groupRate?: string | null; groupMinSize?: number | null; groupMaxSize?: number | null; currency?: string | null; notes?: string | null }) => ({
                  courseId: s.courseId,
                  personalEnabled: s.personalEnabled ?? true,
                  personalRate: s.personalRate ? parseFloat(s.personalRate) : null,
                  groupEnabled: s.groupEnabled ?? false,
                  groupRate: s.groupRate ? parseFloat(s.groupRate) : null,
                  groupMinSize: s.groupMinSize,
                  groupMaxSize: s.groupMaxSize,
                  currency: s.currency || 'ZMW',
                  notes: s.notes,
                })),
              }
            : undefined,
        },
        include: {
          specialties: { include: { course: { select: { code: true, title: true } } } },
          institution: { select: { name: true } },
        },
      });

      await writeSecurityAuditEvent(transaction, {
        actorId: admin.user.id,
        tenantId: tutorInstitutionId,
        action: 'tutor.created',
        entityType: 'tutor',
        entityId: created.id,
        requestId,
      });
      if (isVerified) {
        await writeSecurityAuditEvent(transaction, {
          actorId: admin.user.id,
          tenantId: tutorInstitutionId,
          action: 'tutor.verification.enabled',
          entityType: 'tutor',
          entityId: created.id,
          requestId,
        });
      }
      if (isActive === false) {
        await writeSecurityAuditEvent(transaction, {
          actorId: admin.user.id,
          tenantId: tutorInstitutionId,
          action: 'tutor.status.disabled',
          entityType: 'tutor',
          entityId: created.id,
          requestId,
        });
      }

      return created;
    });

    return NextResponse.json(tutor, { status: 201 });
  } catch (err: unknown) {
    const code = typeof err === 'object' && err !== null && 'code' in err
      ? err.code
      : undefined;
    console.error('Failed to create tutor', code ? { code } : {});
    if (code === 'P2002') {
      return NextResponse.json({ error: 'Email already exists' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to create tutor' }, { status: 500 });
  }
}
