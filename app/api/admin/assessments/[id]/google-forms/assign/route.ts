// app/api/admin/assessments/[id]/google-forms/assign/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { gradeForPercent, isPass, toPercent } from '@/lib/grading/mu-scale';
import { GOOGLE_FORMS_GRADER_VERSION } from '@/lib/integrations/google-forms';

const MANAGE_ROLES = ['ADMIN', 'SUPER_ADMIN', 'LECTURER', 'TUTOR'];

// POST — one-click assign an UNMATCHED Google FormResponse to a student
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await getAuthUser(MANAGE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { formResponseId, userId, email } = body as {
      formResponseId?: string;
      userId?: string;
      email?: string;
    };

    if (!formResponseId || (!userId && !email)) {
      return NextResponse.json(
        { error: 'formResponseId and either userId or email are required' },
        { status: 400 },
      );
    }

    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: { course: { select: { id: true, programme: { select: { institutionId: true } } } } },
    });
    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    if (assessment.course) {
      assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);
      const access = await checkCourseManageAccess(auth, assessment.course.id);
      if (!access.allowed) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    } else if (auth.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const response = await prisma.formResponse.findFirst({
      where: { id: formResponseId, assessmentId: id },
    });
    if (!response) {
      return NextResponse.json({ error: 'Form response not found' }, { status: 404 });
    }

    const student = userId
      ? await prisma.user.findUnique({
          where: { clerkId: userId },
          select: { clerkId: true, email: true, institutionId: true },
        })
      : await prisma.user.findFirst({
          where: { email: email!.trim().toLowerCase() },
          select: { clerkId: true, email: true, institutionId: true },
        });

    if (!student) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }

    const hasScore =
      response.score !== null && response.total !== null && response.total > 0;
    const percentage = hasScore ? toPercent(response.score!, response.total!) : null;
    const band = percentage !== null ? gradeForPercent(percentage) : null;
    const passed =
      percentage !== null
        ? assessment.passMarkOverride
          ? percentage >= assessment.passingScore
          : isPass(percentage)
        : null;

    const updated = await prisma.formResponse.update({
      where: { id: formResponseId },
      data: {
        userId: student.clerkId,
        email: response.email ?? student.email,
        matchReason: null,
        status: response.hasManual ? 'PROVISIONAL' : 'GRADED',
        percentage,
        passed,
        gradeLetter: band?.grade ?? null,
        gradePoints: band?.points ?? null,
        graderVersion: GOOGLE_FORMS_GRADER_VERSION,
        gradedAt: hasScore && !response.hasManual ? new Date() : response.gradedAt,
        gradedBy: auth.userId,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id]/google-forms/assign POST] Error:', error);
    return NextResponse.json({ error: 'Failed to assign form response' }, { status: 500 });
  }
}
