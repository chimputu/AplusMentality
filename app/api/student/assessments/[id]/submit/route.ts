// app/api/student/assessments/[id]/submit/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { gradeAssessment } from '@/lib/grade-assessment';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';

// Grace window in seconds for network latency on timed exam submissions
const TIME_LIMIT_GRACE_SECONDS = 60;

// POST — submit an assessment attempt
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await getAuthUser(['STUDENT']);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { attemptId, answers, timeSpent, tabSwitches, fullscreenExits, copyAttempts, violations } = body;

    if (!attemptId) {
      return NextResponse.json(
        { error: 'Attempt ID is required' },
        { status: 400 }
      );
    }

    // Get student's profile
    const student = await prisma.user.findUnique({
      where: { clerkId: auth.userId },
    });

    if (!student) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    // Get attempt
    const attempt = await prisma.assessmentAttempt.findUnique({
      where: { id: attemptId },
    });

    if (!attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    if (attempt.userId !== student.clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    if (attempt.assessmentId !== id) {
      return NextResponse.json(
        { error: 'Attempt does not belong to this assessment' },
        { status: 403 }
      );
    }

    if (attempt.submittedAt || attempt.autoSubmitted) {
      return NextResponse.json(
        { error: 'This attempt has already been submitted.' },
        { status: 400 }
      );
    }

    // Get assessment with questions and tenant scope
    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        course: {
          select: {
            id: true,
            programme: { select: { institutionId: true } },
          },
        },
        questions: { orderBy: { order: 'asc' } },
      },
    });

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    // SECURITY (H5): Enforce tenant isolation and server-side deadline/timeLimit checks
    if (assessment.course) {
      assertTenantScope(student, assessment.course.programme?.institutionId ?? null);
    }

    const submittedAt = new Date();
    if (assessment.openAt && submittedAt < assessment.openAt) {
      return NextResponse.json({ error: 'This assessment has not opened yet.' }, { status: 403 });
    }
    if (assessment.closeAt && submittedAt.getTime() > assessment.closeAt.getTime() + TIME_LIMIT_GRACE_SECONDS * 1000) {
      return NextResponse.json({ error: 'This assessment has closed.' }, { status: 403 });
    }
    if (assessment.dueDate && submittedAt.getTime() > assessment.dueDate.getTime() + TIME_LIMIT_GRACE_SECONDS * 1000) {
      return NextResponse.json({ error: 'The due date for this assessment has passed.' }, { status: 403 });
    }
    if (assessment.timeLimit && assessment.timeLimit > 0 && attempt.startedAt) {
      const elapsedSeconds = Math.floor((submittedAt.getTime() - new Date(attempt.startedAt).getTime()) / 1000);
      const maxAllowedSeconds = assessment.timeLimit * 60 + TIME_LIMIT_GRACE_SECONDS;
      if (elapsedSeconds > maxAllowedSeconds) {
        return NextResponse.json({ error: 'Time limit exceeded for this attempt.' }, { status: 403 });
      }
    }

    // Compute authoritative server-side elapsed time instead of trusting client timeSpent
    const serverTimeSpent = attempt.startedAt
      ? Math.max(0, Math.floor((submittedAt.getTime() - new Date(attempt.startedAt).getTime()) / 1000))
      : timeSpent;

    // Grade the attempt
    const gradeResult = gradeAssessment({
      questions: assessment.questions,
      answers: answers || [],
      passingScore: assessment.passingScore,
    });

    const submission = await prisma.$transaction(async (transaction) => {
      const claimed = await transaction.assessmentAttempt.updateMany({
        where: {
          id: attemptId,
          userId: student.clerkId,
          assessmentId: id,
          submittedAt: null,
          autoSubmitted: false,
        },
        data: {
          answers,
          submittedAt,
          timeSpent: serverTimeSpent,
          tabSwitches: tabSwitches ?? 0,
          fullscreenExits: fullscreenExits ?? 0,
          copyAttempts: copyAttempts ?? 0,
          violations,
          score: gradeResult.needsManualGrading ? null : gradeResult.score,
          totalPoints: gradeResult.totalPoints,
          percentage: gradeResult.needsManualGrading ? null : gradeResult.percentage,
          passed: gradeResult.needsManualGrading ? null : gradeResult.passed,
          gradedAt: gradeResult.needsManualGrading ? null : submittedAt,
        },
      });

      if (claimed.count === 0) return null;

      const updatedAttempt = await transaction.assessmentAttempt.findUnique({
        where: { id: attemptId },
      });
      if (!updatedAttempt) {
        throw new Error('Submitted attempt could not be loaded');
      }

      if (assessment.keepBestScore && !gradeResult.needsManualGrading) {
        const gradedAttempts = await transaction.assessmentAttempt.findMany({
          where: {
            assessmentId: id,
            userId: student.clerkId,
            submittedAt: { not: null },
            percentage: { not: null },
          },
          select: { id: true, percentage: true, submittedAt: true },
          orderBy: [{ percentage: 'desc' }, { submittedAt: 'desc' }],
          take: 1,
        });

        const bestAttemptId = gradedAttempts[0]?.id;
        if (bestAttemptId) {
          await transaction.assessmentAttempt.updateMany({
            where: {
              assessmentId: id,
              userId: student.clerkId,
              isBest: true,
              id: { not: bestAttemptId },
            },
            data: { isBest: false },
          });
          await transaction.assessmentAttempt.updateMany({
            where: {
              id: bestAttemptId,
              assessmentId: id,
              userId: student.clerkId,
            },
            data: { isBest: true },
          });
        }
      }

      const formResponse = assessment.mode === 'GOOGLE_FORM'
        ? await transaction.formResponse.create({
            data: {
              assessmentId: id,
              userId: student.clerkId,
              status: 'SUBMITTED',
              submittedAt,
            },
          })
        : null;

      return { updatedAttempt, formResponse };
    });

    if (!submission) {
      return NextResponse.json(
        { error: 'This attempt has already been submitted.' },
        { status: 409 }
      );
    }

    if (submission.formResponse) {
      return NextResponse.json({
        attempt: submission.updatedAttempt,
        formResponse: submission.formResponse,
        grade: gradeResult,
      });
    }

    return NextResponse.json({
      attempt: submission.updatedAttempt,
      grade: gradeResult,
    });
  } catch (error: unknown) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[student/assessments/[id]/submit POST] Error');
    return NextResponse.json(
      { error: 'Failed to submit assessment' },
      { status: 500 }
    );
  }
}
