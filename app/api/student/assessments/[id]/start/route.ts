// app/api/student/assessments/[id]/start/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { computeAttemptPolicy } from '@/lib/attempt-policy';
import { stripQuestionAnswerKey } from '@/lib/assessment/reveal-policy';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import {
  checkAssessmentWindow,
  computeEffectiveDeadline,
  computeRemainingSeconds,
} from '@/lib/assessment/window';

// POST — start or resume an assessment attempt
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

    // Get student's profile
    const student = await prisma.user.findUnique({
      where: { clerkId: auth.userId },
    });

    if (!student) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    // Get assessment — SECURITY: explicit select on questions to never fetch/leak answer keys
    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        course: {
          select: {
            id: true,
            programme: { select: { institutionId: true } },
          },
        },
        questions: {
          orderBy: { order: 'asc' },
          select: {
            id: true,
            assessmentId: true,
            order: true,
            type: true,
            prompt: true,
            imageUrl: true,
            options: true,
            points: true,
            difficulty: true,
            questionOptions: {
              orderBy: { order: 'asc' },
              select: {
                id: true,
                text: true,
                order: true,
              },
            },
          },
        },
        attempts: {
          where: { userId: student.clerkId },
          orderBy: { startedAt: 'desc' },
        },
        overrides: {
          where: { userId: { in: [student.clerkId, student.id] } },
        },
      },
    });

    if (!assessment) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 });
    }

    // SECURITY (H5): Enforce tenant isolation when course relation is present
    if (assessment.course) {
      assertTenantScope(student, assessment.course.programme?.institutionId ?? null);
    }

    if (assessment.mode !== 'NATIVE') {
      return NextResponse.json(
        { error: 'This assessment is a Google Form. Open it directly.' },
        { status: 400 }
      );
    }

    if (!assessment.isPublished) {
      return NextResponse.json(
        { error: 'This assessment is not published yet.' },
        { status: 403 }
      );
    }

    // Check if assessment is open (strict 0s grace on start; see lib/assessment/window.ts)
    const now = new Date();
    const windowCheck = checkAssessmentWindow(assessment, now, 'start');
    if (!windowCheck.allowed) {
      return NextResponse.json(
        { error: windowCheck.reason },
        { status: 403 }
      );
    }

    // Check attempt policy
    const policy = computeAttemptPolicy({
      attempts: assessment.attempts.map(a => ({
        id: a.id,
        attemptNumber: a.attemptNumber,
        submittedAt: a.submittedAt,
        score: a.score,
        startedAt: a.startedAt,
      })),
      attemptsMax: assessment.attemptsMax,
      cooldownHrs: assessment.attemptCooldownHrs,
      override:
        assessment.overrides.find((item) => item.userId === student.clerkId) ??
        assessment.overrides.find((item) => item.userId === student.id) ??
        null,
      now,
    });

    if (!policy.canStart) {
      return NextResponse.json(
        { error: policy.reason, policy },
        { status: 403 }
      );
    }

    // Strip any answer-key metadata (defense-in-depth) and omit internal overrides from client payload
    const { overrides: _overrides, ...assessmentWithoutOverrides } = assessment;
    void _overrides;
    const safeQuestions = assessment.questions.map((q) =>
      stripQuestionAnswerKey(q as unknown as Record<string, unknown>)
    );

    // Check for existing unsubmitted attempt
    const activeAttempt = assessment.attempts.find(
      a => !a.submittedAt
    );

    if (activeAttempt) {
      // Resume existing attempt with server-computed remaining time
      return NextResponse.json({
        attempt: activeAttempt,
        remainingSeconds: computeRemainingSeconds(assessment, now, activeAttempt.startedAt),
        effectiveDeadline: computeEffectiveDeadline(assessment, activeAttempt.startedAt)?.toISOString() ?? null,
        assessment: {
          ...assessmentWithoutOverrides,
          questions: safeQuestions,
        },
        policy,
      });
    }

    // Create new attempt
    const attemptNumber = assessment.attempts.length + 1;

    const attempt = await prisma.assessmentAttempt.create({
      data: {
        assessmentId: id,
        userId: student.clerkId,
        attemptNumber,
      },
    });

    // Prepare questions (shuffle if needed)
    let questions = safeQuestions;
    if (assessment.shuffleQs) {
      questions = [...questions].sort(() => Math.random() - 0.5);
    }

    return NextResponse.json({
      attempt,
      remainingSeconds: computeRemainingSeconds(assessment, now, attempt.startedAt),
      effectiveDeadline: computeEffectiveDeadline(assessment, attempt.startedAt)?.toISOString() ?? null,
      assessment: {
        ...assessmentWithoutOverrides,
        questions,
      },
      policy,
    });
  } catch (error) {
    if (error instanceof TenantScopeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[student/assessments/[id]/start POST] Error');
    return NextResponse.json(
      { error: 'Failed to start assessment' },
      { status: 500 }
    );
  }
}
