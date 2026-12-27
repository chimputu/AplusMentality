// app/api/student/assessments/[id]/submit/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { gradeAssessment } from '@/lib/grade-assessment';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { checkAssessmentWindow } from '@/lib/assessment/window';
import {
  getStudentCourseEnrollment,
  resolveEffectiveAssessmentWindow,
} from '@/lib/auth/enrollment';
import type { Prisma } from '../../../../../../generated/prisma/client';

interface RawAnswerInput {
  questionId?: unknown;
  selectedOptionId?: unknown;
  selectedId?: unknown;
  textAnswer?: unknown;
  text?: unknown;
  numericAnswer?: unknown;
  matchingAnswer?: unknown;
}

function isAnswerFilled(answer: {
  selectedOptionId?: string | null;
  textAnswer?: string | null;
  numericAnswer?: number | null;
  matchingAnswer?: unknown;
}): boolean {
  if (typeof answer.selectedOptionId === 'string' && answer.selectedOptionId.trim().length > 0) {
    return true;
  }
  if (typeof answer.textAnswer === 'string' && answer.textAnswer.trim().length > 0) {
    return true;
  }
  if (typeof answer.numericAnswer === 'number' && Number.isFinite(answer.numericAnswer)) {
    return true;
  }
  if (Array.isArray(answer.matchingAnswer) && answer.matchingAnswer.length > 0) {
    return true;
  }
  return false;
}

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
        questions: {
          orderBy: { order: 'asc' },
          include: { questionOptions: { orderBy: { order: 'asc' } } },
        },
        retakeWindows: {
          select: {
            id: true,
            title: true,
            openAt: true,
            closeAt: true,
            extraAttempts: true,
            studentIds: true,
            appliesToCarried: true,
          },
        },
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
    const enrollment = assessment.course?.id
      ? await getStudentCourseEnrollment(student.clerkId, assessment.course.id)
      : null;
    const { window: effectiveWindow } = resolveEffectiveAssessmentWindow(
      assessment,
      assessment.retakeWindows,
      {
        clerkUserId: student.clerkId,
        enrollmentStatus: enrollment?.status ?? null,
        now: submittedAt,
      },
    );

    const windowCheck = checkAssessmentWindow(
      effectiveWindow,
      submittedAt,
      'submit',
      attempt.startedAt ? new Date(attempt.startedAt) : null,
    );
    if (!windowCheck.allowed && !windowCheck.expired) {
      return NextResponse.json({ error: windowCheck.reason }, { status: 403 });
    }
    const isLateExpired = !windowCheck.allowed && Boolean(windowCheck.expired);

    // Compute authoritative server-side elapsed time instead of trusting client timeSpent
    const serverTimeSpent = attempt.startedAt
      ? Math.max(0, Math.floor((submittedAt.getTime() - new Date(attempt.startedAt).getTime()) / 1000))
      : timeSpent;

    // After the grace period expires, ignore any new answers in the request body and
    // grade ONLY what was already persisted before the deadline.
    const rawAnswers: RawAnswerInput[] = isLateExpired
      ? []
      : answers === undefined || answers === null
        ? []
        : answers;
    if (!Array.isArray(rawAnswers)) {
      return NextResponse.json({ error: 'Answers must be an array' }, { status: 400 });
    }

    const isGoogleForm = assessment.mode === 'GOOGLE_FORM';

    if (!isGoogleForm && !isLateExpired) {
      const validQuestionIds = new Set(assessment.questions.map((q) => q.id));
      const seenQuestionIds = new Set<string>();

      for (const raw of rawAnswers) {
        if (!raw || typeof raw.questionId !== 'string' || !raw.questionId) {
          return NextResponse.json({ error: 'Each answer must include a valid questionId' }, { status: 400 });
        }
        if (!validQuestionIds.has(raw.questionId)) {
          return NextResponse.json(
            { error: `Answer references unknown questionId: ${raw.questionId}` },
            { status: 400 }
          );
        }
        if (seenQuestionIds.has(raw.questionId)) {
          return NextResponse.json(
            { error: `Duplicate answer for questionId: ${raw.questionId}` },
            { status: 400 }
          );
        }
        seenQuestionIds.add(raw.questionId);
      }

      const isTimeLimitExpired =
        Boolean(effectiveWindow.timeLimit && effectiveWindow.timeLimit > 0 && attempt.startedAt) &&
        typeof serverTimeSpent === 'number' &&
        serverTimeSpent >= (effectiveWindow.timeLimit ?? 0) * 60;
      const isCloseAtReached =
        Boolean(effectiveWindow.closeAt) && submittedAt.getTime() >= effectiveWindow.closeAt!.getTime();
      const isDueDateReached =
        Boolean(effectiveWindow.dueDate) && submittedAt.getTime() >= effectiveWindow.dueDate!.getTime();
      const isExpiredAutoSubmit = isTimeLimitExpired || isCloseAtReached || isDueDateReached;

      if (!assessment.allowPartialSubmission && !isExpiredAutoSubmit) {
        const answerByQuestion = new Map(
          rawAnswers.map((raw) => [
            raw.questionId as string,
            {
              selectedOptionId:
                typeof raw.selectedOptionId === 'string'
                  ? raw.selectedOptionId
                  : typeof raw.selectedId === 'string'
                    ? raw.selectedId
                    : null,
              textAnswer:
                typeof raw.textAnswer === 'string'
                  ? raw.textAnswer
                  : typeof raw.text === 'string'
                    ? raw.text
                    : null,
              numericAnswer:
                typeof raw.numericAnswer === 'number' ? raw.numericAnswer : null,
              matchingAnswer: raw.matchingAnswer ?? null,
            },
          ])
        );

        const missingRequired = assessment.questions.filter((q) => {
          const isRequired = (q as { isRequired?: boolean }).isRequired ?? true;
          if (!isRequired) return false;
          const ans = answerByQuestion.get(q.id);
          return !ans || !isAnswerFilled(ans);
        });

        if (missingRequired.length > 0) {
          return NextResponse.json(
            {
              error: 'All required questions must be answered before submitting.',
              missingQuestionIds: missingRequired.map((q) => q.id),
            },
            { status: 400 }
          );
        }
      }
    }

    const submission = await prisma.$transaction(async (transaction) => {
      // Atomic claim before writing Answer rows so concurrent submits cannot race.
      const claimed = await transaction.assessmentAttempt.updateMany({
        where: {
          id: attemptId,
          userId: student.clerkId,
          assessmentId: id,
          submittedAt: null,
          autoSubmitted: false,
        },
        data: {
          submittedAt,
          ...(isLateExpired ? { autoSubmitted: true } : {}),
          timeSpent: serverTimeSpent,
          tabSwitches: tabSwitches ?? 0,
          fullscreenExits: fullscreenExits ?? 0,
          copyAttempts: copyAttempts ?? 0,
          violations,
        },
      });

      if (claimed.count === 0) return null;

      if (isGoogleForm) {
        // GOOGLE_FORM submissions stay PENDING until matched by webhook or graded manually; never score 0.
        const updatedAttempt = await transaction.assessmentAttempt.update({
          where: { id: attemptId },
          data: {
            score: null,
            totalPoints: null,
            percentage: null,
            passed: null,
            gradeLetter: null,
            gradePoints: null,
            graderVersion: null,
            gradedAt: null,
          },
        });

        const formResponse = await transaction.formResponse.create({
          data: {
            assessmentId: id,
            userId: student.clerkId,
            status: 'PENDING',
            submittedAt,
          },
        });

        return { updatedAttempt, formResponse, gradeResult: null };
      }

      // Persist normalized Answer rows in the same transaction
      for (const raw of rawAnswers) {
        const questionId = raw.questionId as string;
        const selectedOptionId =
          typeof raw.selectedOptionId === 'string'
            ? raw.selectedOptionId
            : typeof raw.selectedId === 'string'
              ? raw.selectedId
              : null;
        const textAnswer =
          typeof raw.textAnswer === 'string'
            ? raw.textAnswer
            : typeof raw.text === 'string'
              ? raw.text
              : null;
        const numericAnswer =
          typeof raw.numericAnswer === 'number' && Number.isFinite(raw.numericAnswer)
            ? raw.numericAnswer
            : null;
        const matchingAnswer = Array.isArray(raw.matchingAnswer)
          ? (raw.matchingAnswer as Prisma.InputJsonValue)
          : undefined;

        await transaction.answer.upsert({
          where: {
            attemptId_questionId: {
              attemptId,
              questionId,
            },
          },
          create: {
            attemptId,
            questionId,
            selectedOptionId,
            textAnswer,
            numericAnswer,
            matchingAnswer,
          },
          update: {
            selectedOptionId,
            textAnswer,
            numericAnswer,
            matchingAnswer,
          },
        });
      }

      // Grade authoritatively from persisted Answer rows, NOT from the raw request body
      const storedRows = await transaction.answer.findMany({
        where: { attemptId },
      });

      const answersFromRows = storedRows.map((row) => ({
        questionId: row.questionId,
        selectedOptionId: row.selectedOptionId,
        textAnswer: row.textAnswer,
        numericAnswer: row.numericAnswer,
        matchingAnswer: Array.isArray(row.matchingAnswer)
          ? (row.matchingAnswer as Array<{ left: string; right: string }>)
          : null,
      }));

      // Fallback to answers saved in `attempt.answers` JSON (e.g. via saveAnswer action)
      // if no normalised Answer rows exist yet.
      let answersForGrader = answersFromRows;
      if (answersForGrader.length === 0 && attempt.answers && typeof attempt.answers === 'object') {
        if (Array.isArray(attempt.answers)) {
          answersForGrader = (attempt.answers as RawAnswerInput[])
            .filter((item): item is RawAnswerInput & { questionId: string } => typeof item?.questionId === 'string')
            .map((raw) => ({
              questionId: raw.questionId,
              selectedOptionId:
                typeof raw.selectedOptionId === 'string'
                  ? raw.selectedOptionId
                  : typeof raw.selectedId === 'string'
                    ? raw.selectedId
                    : null,
              textAnswer:
                typeof raw.textAnswer === 'string'
                  ? raw.textAnswer
                  : typeof raw.text === 'string'
                    ? raw.text
                    : null,
              numericAnswer:
                typeof raw.numericAnswer === 'number' && Number.isFinite(raw.numericAnswer)
                  ? raw.numericAnswer
                  : null,
              matchingAnswer: Array.isArray(raw.matchingAnswer)
                ? (raw.matchingAnswer as Array<{ left: string; right: string }>)
                : null,
            }));
        } else {
          const map = attempt.answers as Record<string, Record<string, unknown>>;
          answersForGrader = Object.entries(map).map(([questionId, value]) => ({
            questionId,
            selectedOptionId: typeof value?.selectedOptionId === 'string' ? value.selectedOptionId : null,
            textAnswer: typeof value?.textAnswer === 'string' ? value.textAnswer : null,
            numericAnswer: typeof value?.numericAnswer === 'number' ? value.numericAnswer : null,
            matchingAnswer: Array.isArray(value?.matchingAnswer)
              ? (value.matchingAnswer as Array<{ left: string; right: string }>)
              : null,
          }));
        }
      }

      const gradeResult = gradeAssessment({
        questions: assessment.questions,
        answers: answersForGrader,
        passingScore: assessment.passingScore,
        passMarkOverride: assessment.passMarkOverride ?? false,
      });

      // Persist per-question grading outcomes on stored Answer rows
      for (const item of gradeResult.breakdown) {
        const hasRow = storedRows.some((r) => r.questionId === item.questionId);
        if (hasRow) {
          await transaction.answer.update({
            where: {
              attemptId_questionId: {
                attemptId,
                questionId: item.questionId,
              },
            },
            data: {
              isCorrect: item.isCorrect,
              pointsEarned: item.needsManualGrading ? null : item.earned,
              feedback: item.feedback ?? null,
            },
          });
        }
      }

      const updatedAttempt = await transaction.assessmentAttempt.update({
        where: { id: attemptId },
        data: {
          ...(isLateExpired ? {} : { answers: rawAnswers as unknown as Prisma.InputJsonValue }),
          score: gradeResult.needsManualGrading ? null : gradeResult.score,
          totalPoints: gradeResult.totalPoints,
          percentage: gradeResult.needsManualGrading ? null : gradeResult.percentage,
          passed: gradeResult.needsManualGrading ? null : gradeResult.passed,
          gradeLetter: gradeResult.needsManualGrading ? null : gradeResult.gradeLetter,
          gradePoints: gradeResult.needsManualGrading ? null : gradeResult.gradePoints,
          graderVersion: gradeResult.graderVersion,
          gradedAt: gradeResult.needsManualGrading ? null : submittedAt,
        },
      });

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

      return { updatedAttempt, formResponse: null, gradeResult };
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
        grade: null,
        status: 'PENDING',
        autoSubmitted: isLateExpired,
        lateFinalized: isLateExpired,
      });
    }

    return NextResponse.json({
      attempt: submission.updatedAttempt,
      grade: submission.gradeResult,
      autoSubmitted: isLateExpired,
      lateFinalized: isLateExpired,
      ignoredNewAnswers: isLateExpired,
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
