import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { recordActivityLog } from '@/lib/audit-logger';

const applySchema = z
  .object({
    courseId: z.string().trim().min(1).max(100),
    message: z.string().trim().max(1000).optional().nullable(),
  })
  .strict();

/** Tutor applies to teach a course. An admin must approve before they take control. */
export async function POST(req: NextRequest) {
  const auth = await getAuthUser(['TUTOR', 'LECTURER']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const parsed = applySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid application', details: parsed.error.issues }, { status: 400 });
  }

  try {
    const tutor = await prisma.tutor.findFirst({
      where: { userId: auth.user.id },
      select: { id: true, institutionId: true, isActive: true },
    });
    if (!tutor || !tutor.isActive) {
      return NextResponse.json({ error: 'Active tutor profile required' }, { status: 403 });
    }

    const course = await prisma.course.findFirst({
      where: { id: parsed.data.courseId, isPublished: true },
      select: { id: true, code: true, title: true, tutorId: true, programme: { select: { institutionId: true } } },
    });
    const courseInstitution = course?.programme?.institutionId ?? null;
    if (!course || (tutor.institutionId && courseInstitution && tutor.institutionId !== courseInstitution)) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }
    if (course.tutorId === tutor.id) {
      return NextResponse.json({ error: 'You already teach this course' }, { status: 409 });
    }

    const existing = await prisma.courseTeachingApplication.findUnique({
      where: { tutorId_courseId: { tutorId: tutor.id, courseId: course.id } },
      select: { id: true, status: true },
    });
    if (existing && (existing.status === 'PENDING' || existing.status === 'APPROVED')) {
      return NextResponse.json({ error: `Application already ${existing.status.toLowerCase()}` }, { status: 409 });
    }

    const application = existing
      ? await prisma.courseTeachingApplication.update({
          where: { id: existing.id },
          data: {
            status: 'PENDING',
            message: parsed.data.message || null,
            decidedById: null,
            decisionNote: null,
            decidedAt: null,
          },
        })
      : await prisma.courseTeachingApplication.create({
          data: { tutorId: tutor.id, courseId: course.id, message: parsed.data.message || null },
        });

    await recordActivityLog({
      userId: auth.user.id,
      universityId: courseInstitution ?? tutor.institutionId,
      userRole: auth.role,
      category: 'ADMIN_ACTION',
      action: `Applied to teach ${course.code} - ${course.title}`,
      request: req,
      resourceType: 'CourseTeachingApplication',
      resourceId: application.id,
      metadata: { courseId: course.id },
    });

    return NextResponse.json({ id: application.id, status: application.status }, { status: 201 });
  } catch (error) {
    console.error('[CourseApplications] POST failed:', error);
    return NextResponse.json({ error: 'Failed to submit application' }, { status: 500 });
  }
}

/** Withdraw own pending application: DELETE ?id= */
export async function DELETE(req: NextRequest) {
  const auth = await getAuthUser(['TUTOR', 'LECTURER']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  const tutor = await prisma.tutor.findFirst({ where: { userId: auth.user.id }, select: { id: true } });
  if (!tutor) return NextResponse.json({ error: 'Tutor profile not found' }, { status: 404 });

  const result = await prisma.courseTeachingApplication.updateMany({
    where: { id, tutorId: tutor.id, status: 'PENDING' },
    data: { status: 'WITHDRAWN' },
  });
  if (result.count === 0) return NextResponse.json({ error: 'Pending application not found' }, { status: 404 });
  return NextResponse.json({ success: true });
}
