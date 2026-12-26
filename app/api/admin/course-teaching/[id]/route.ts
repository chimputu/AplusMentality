import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { recordActivityLog } from '@/lib/audit-logger';

const decisionSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    note: z.string().trim().max(1000).optional().nullable(),
  })
  .strict();

/** Admin (own university) or platform admin approves/rejects a tutor's request to teach a course. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid decision', details: parsed.error.issues }, { status: 400 });
  }
  const { decision, note } = parsed.data;

  try {
    const application = await prisma.courseTeachingApplication.findUnique({
      where: { id },
      include: {
        tutor: { select: { id: true, fullName: true, user: { select: { id: true, clerkId: true } } } },
        course: {
          select: {
            id: true, code: true, title: true, tutorId: true,
            programme: { select: { institutionId: true } },
          },
        },
      },
    });
    if (!application) return NextResponse.json({ error: 'Application not found' }, { status: 404 });

    const institutionId = application.course.programme?.institutionId ?? null;
    // Tenant isolation: university admins only act inside their own institution
    if (auth.role === 'ADMIN' && (!auth.user.institutionId || auth.user.institutionId !== institutionId)) {
      return NextResponse.json({ error: 'Application not found' }, { status: 404 });
    }
    if (application.status !== 'PENDING') {
      return NextResponse.json({ error: `Application already ${application.status.toLowerCase()}` }, { status: 409 });
    }
    if (decision === 'APPROVED' && application.course.tutorId && application.course.tutorId !== application.tutorId) {
      return NextResponse.json(
        { error: 'This course already has an assigned tutor. Remove them first.' },
        { status: 409 },
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.courseTeachingApplication.update({
        where: { id },
        data: { status: decision, decidedById: auth.user.id, decisionNote: note || null, decidedAt: new Date() },
      });
      if (decision === 'APPROVED') {
        await tx.course.update({ where: { id: application.courseId }, data: { tutorId: application.tutorId } });
        await tx.tutorSpecialty.upsert({
          where: { tutorId_courseId: { tutorId: application.tutorId, courseId: application.courseId } },
          create: { tutorId: application.tutorId, courseId: application.courseId },
          update: {},
        });
      }
    });

    const label = `${application.course.code} - ${application.course.title}`;
    if (application.tutor.user?.clerkId) {
      await prisma.notification.create({
        data: {
          userId: application.tutor.user.clerkId,
          type: 'TUTOR_COURSE_APPLICATION',
          title: decision === 'APPROVED' ? 'Teaching request approved' : 'Teaching request declined',
          description:
            decision === 'APPROVED'
              ? `You are now the tutor for ${label}. You can manage its content.`
              : `Your request to teach ${label} was declined.${note ? ` Reason: ${note}` : ''}`,
        },
      }).catch((e: unknown) => console.error('[CourseTeaching] notification failed:', e));
    }

    // Visible to the university admin and platform admin in Monitoring
    await recordActivityLog({
      userId: auth.user.id,
      universityId: institutionId,
      userRole: auth.role,
      category: 'ADMIN_ACTION',
      action: `${decision === 'APPROVED' ? 'Approved' : 'Rejected'} ${application.tutor.fullName} to teach ${label}`,
      status: decision === 'APPROVED' ? 'SUCCESS' : 'WARNING',
      request: req,
      resourceType: 'CourseTeachingApplication',
      resourceId: id,
      metadata: { tutorId: application.tutorId, courseId: application.courseId, decision },
    });

    return NextResponse.json({ success: true, status: decision });
  } catch (error) {
    console.error('[CourseTeaching] PATCH failed:', error);
    return NextResponse.json({ error: 'Failed to update application' }, { status: 500 });
  }
}
