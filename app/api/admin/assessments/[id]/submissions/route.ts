// app/api/admin/assessments/[id]/submissions/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { GRADER_VERSION } from '@/lib/assessment/grader';
import { gradeForPercent, isPass, toPercent } from '@/lib/grading/mu-scale';

const GRADE_ROLES = ['ADMIN', 'SUPER_ADMIN', 'LECTURER', 'TUTOR'];

// GET — list submissions for an assessment (admins in institution or assigned lecturers/tutors)
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(GRADE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const filter = searchParams.get('filter'); // 'ALL' | 'PENDING' | 'GRADED'

    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: { course: { select: { id: true, programme: { select: { institutionId: true } } } } },
    });
    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    // SECURITY: Enforce tenant scoping and assigned-course access for lecturers/tutors
    if (assessment.course) {
      assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);
      const access = await checkCourseManageAccess(auth, assessment.course.id);
      if (!access.allowed) {
        return NextResponse.json(
          { error: 'Forbidden' },
          { status: access.reason === 'not_found' ? 404 : 403 }
        );
      }
    } else if (auth.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    let submissions: unknown[] = [];

    if (assessment.mode === 'NATIVE') {
      const where: { assessmentId: string; score?: number | { not: number | null } | null } = { assessmentId: id };
      if (filter === 'PENDING') where.score = null;
      if (filter === 'GRADED') where.score = { not: null };

      submissions = await prisma.assessmentAttempt.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });
    } else {
      // GOOGLE_FORM mode
      const where: { assessmentId: string; status?: string; score?: number | { not: number | null } | null } = { assessmentId: id };
      if (filter === 'PENDING') where.status = 'PENDING';
      if (filter === 'UNMATCHED') where.status = 'UNMATCHED';
      if (filter === 'PROVISIONAL') where.status = 'PROVISIONAL';
      if (filter === 'GRADED') where.status = 'GRADED';

      submissions = await prisma.formResponse.findMany({
        where,
        orderBy: { submittedAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });
    }

    return NextResponse.json(submissions);
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id]/submissions GET] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch submissions' },
      { status: 500 }
    );
  }
}

// PUT — manually grade a submission (admins in institution or assigned lecturers/tutors)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(GRADE_ROLES);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { submissionId, score, total, feedback, mode } = body;

    if (!submissionId) {
      return NextResponse.json(
        { error: 'Submission ID is required' },
        { status: 400 }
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
        return NextResponse.json(
          { error: 'You can only grade submissions for courses you manage' },
          { status: access.reason === 'not_found' ? 404 : 403 }
        );
      }
    } else if (auth.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (typeof score !== 'number' || !Number.isFinite(score) || score < 0) {
      return NextResponse.json({ error: 'Valid non-negative score is required' }, { status: 400 });
    }
    if (total !== undefined && total !== null && (typeof total !== 'number' || !Number.isFinite(total) || total < 0)) {
      return NextResponse.json({ error: 'Valid non-negative total is required' }, { status: 400 });
    }

    const effectiveMode = mode ?? assessment.mode;
    let updated;

    if (effectiveMode === 'NATIVE') {
      const existingAttempt = await prisma.assessmentAttempt.findFirst({
        where: { id: submissionId, assessmentId: id },
        select: { id: true, totalPoints: true },
      });
      if (!existingAttempt) {
        return NextResponse.json({ error: 'Submission not found for this assessment' }, { status: 404 });
      }

      const effectiveTotal =
        typeof total === 'number' && total > 0
          ? total
          : existingAttempt.totalPoints;

      if (typeof effectiveTotal === 'number' && effectiveTotal > 0 && score > effectiveTotal) {
        return NextResponse.json(
          { error: `Score (${score}) cannot exceed total marks (${effectiveTotal})` },
          { status: 400 },
        );
      }

      const hasTotal = typeof effectiveTotal === 'number' && effectiveTotal > 0;
      const percentage = hasTotal ? toPercent(score, effectiveTotal) : null;
      const band = percentage !== null ? gradeForPercent(percentage) : null;
      const passed =
        percentage !== null
          ? assessment.passMarkOverride
            ? percentage >= assessment.passingScore
            : isPass(percentage)
          : null;

      updated = await prisma.assessmentAttempt.update({
        where: { id: submissionId },
        data: {
          score,
          totalPoints: effectiveTotal ?? null,
          percentage,
          passed,
          gradeLetter: band?.grade ?? null,
          gradePoints: band?.points ?? null,
          graderVersion: GRADER_VERSION,
          feedback,
          gradedAt: new Date(),
          gradedBy: auth.userId,
        },
      });
    } else {
      const existingResponse = await prisma.formResponse.findFirst({
        where: { id: submissionId, assessmentId: id },
        select: { id: true, total: true },
      });
      if (!existingResponse) {
        return NextResponse.json({ error: 'Submission not found for this assessment' }, { status: 404 });
      }

      const effectiveTotal =
        typeof total === 'number' && total > 0
          ? total
          : existingResponse.total;

      if (typeof effectiveTotal === 'number' && effectiveTotal > 0 && score > effectiveTotal) {
        return NextResponse.json(
          { error: `Score (${score}) cannot exceed total marks (${effectiveTotal})` },
          { status: 400 },
        );
      }

      const hasTotal = typeof effectiveTotal === 'number' && effectiveTotal > 0;
      const percentage = hasTotal ? toPercent(score, effectiveTotal) : null;
      const band = percentage !== null ? gradeForPercent(percentage) : null;
      const passed =
        percentage !== null
          ? assessment.passMarkOverride
            ? percentage >= assessment.passingScore
            : isPass(percentage)
          : null;

      updated = await prisma.formResponse.update({
        where: { id: submissionId },
        data: {
          score,
          total: effectiveTotal ?? null,
          percentage,
          passed,
          gradeLetter: band?.grade ?? null,
          gradePoints: band?.points ?? null,
          feedback,
          status: 'GRADED',
          gradedAt: new Date(),
          gradedBy: auth.userId,
        },
      });
    }

    return NextResponse.json(updated);
  } catch (error: unknown) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[admin/assessments/[id]/submissions PUT] Error:', error);
    return NextResponse.json(
      { error: 'Failed to grade submission' },
      { status: 500 }
    );
  }
}
