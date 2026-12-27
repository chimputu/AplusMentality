'use server';

import { pickCountingAttemptForStudent } from '@/lib/grading/gradebook';

// Attempt server actions — for students to take assessments
import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { type AnswerInput } from '@/lib/assessment/grader';
import { gradeAssessment } from '@/lib/grade-assessment';
import {
  checkAssessmentWindow,
  computeEffectiveDeadline,
  computeRemainingSeconds,
} from '@/lib/assessment/window';
import {
  getStudentCourseEnrollment,
  resolveEffectiveAssessmentWindow,
} from '@/lib/auth/enrollment';
import { needsRealName, REAL_NAME_ASSESSMENT_MESSAGE } from '@/lib/auth/profile-name';

type StoredAnswer = Partial<AnswerInput> & { answeredAt?: string };
import { canRevealAnswers, stripQuestionAnswerKey } from '@/lib/assessment/reveal-policy';

// ============================================
// Internal Helpers
// ============================================

async function requireUser() {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    include: { institution: { select: { id: true, name: true } } },
  });
  if (!user) throw new Error('User not found');
  return user;
}

async function requireStudent() {
  const user = await requireUser();
  if (user.role !== 'STUDENT') throw new Error('Student access required');
  if (!user.institutionId) throw new Error('Student must be assigned to an institution.');
  return user;
}

type StudentUser = Awaited<ReturnType<typeof requireStudent>>;

/** Fail-closed tenant + schedule-window gate for student attempt actions. */
function assertAssessmentAccessible(user: StudentUser, assessment: {
  isPublished: boolean;
  openAt: Date | null;
  closeAt: Date | null;
  course?: { programme?: { institutionId: string | null } | null } | null;
}) {
  if (!assessment.isPublished) throw new Error('Assessment is not available');
  const institutionId = assessment.course?.programme?.institutionId;
  if (!institutionId || institutionId !== user.institutionId) {
    throw new Error('Assessment not found');
  }
  const now = new Date();
  if (assessment.openAt && now < assessment.openAt) throw new Error('Assessment is not open yet');
  if (assessment.closeAt && now > assessment.closeAt) throw new Error('Assessment is closed');
}

// ============================================
// Schemas
// ============================================

const saveAnswerSchema = z.object({
  attemptId: z.string(),
  questionId: z.string(),
  selectedOptionId: z.string().optional(),
  textAnswer: z.string().optional(),
  numericAnswer: z.number().optional(),
  matchingAnswer: z.array(z.object({
    left: z.string(),
    right: z.string(),
  })).optional(),
});

// ============================================
// Server Actions
// ============================================

export async function getAssessmentForStudent(assessmentId: string) {
  const user = await requireStudent();

  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    include: {
      questions: {
        orderBy: { order: 'asc' },
        select: {
          id: true,
          type: true,
          prompt: true,
          imageUrl: true,
          options: true,
          matchingPairs: true,
          points: true,
          order: true,
        },
      },
      course: { select: { id: true, code: true, title: true, programme: { select: { institutionId: true } } } },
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

  if (!assessment) throw new Error('Assessment not found');
  const now = new Date();
  const enrollment = await getStudentCourseEnrollment(user.clerkId, assessment.courseId);
  if (!enrollment) {
    throw new Error('You must be enrolled in this course to access this assessment.');
  }

  const { window: effectiveWindow, extraAttempts } = resolveEffectiveAssessmentWindow(
    assessment,
    assessment.retakeWindows,
    { clerkUserId: user.clerkId, enrollmentStatus: enrollment.status, now },
  );
  assertAssessmentAccessible(user, { ...assessment, openAt: effectiveWindow.openAt ?? null, closeAt: effectiveWindow.closeAt ?? null });

  // Check if user already has an in-progress attempt
  let existingAttempt = await prisma.assessmentAttempt.findFirst({
    where: {
      assessmentId,
      userId: user.clerkId,
      submittedAt: null,
      autoSubmitted: false,
    },
  });

  // Finalise abandoned expired attempts using already-saved answers instead of leaving them open
  if (existingAttempt) {
    const windowCheck = checkAssessmentWindow(effectiveWindow, now, 'submit', existingAttempt.startedAt);
    if (!windowCheck.allowed && windowCheck.expired) {
      await finalizeSavedAttempt(existingAttempt.id, user.clerkId, now);
      existingAttempt = null;
    }
  }

  // Check attempt count
  const completedCount = await prisma.assessmentAttempt.count({
    where: {
      assessmentId,
      userId: user.clerkId,
      submittedAt: { not: null },
    },
  });

  const effectiveAttemptsMax = assessment.attemptsMax + extraAttempts;
  if (completedCount >= effectiveAttemptsMax && !existingAttempt) {
    throw new Error('Maximum attempts reached');
  }

  // Sanitize questions — strip all answer-key fields; for MATCHING expose only matchingLeft + shuffled matchingRight
  const sanitizedQuestions = assessment.questions.map((q) =>
    stripQuestionAnswerKey(q as unknown as Record<string, unknown>) as unknown as typeof q & {
      matchingLeft?: string[];
      matchingRight?: string[];
    },
  );

  const rawSaved = existingAttempt?.answers;
  const initialAnswers =
    rawSaved && typeof rawSaved === 'object' && !Array.isArray(rawSaved)
      ? (rawSaved as Record<string, Record<string, unknown>>)
      : {};

  const effectiveDeadline = computeEffectiveDeadline(effectiveWindow, existingAttempt?.startedAt ?? null);
  const remainingSeconds = computeRemainingSeconds(effectiveWindow, now, existingAttempt?.startedAt ?? null);

  return {
    assessment: {
      ...assessment,
      questions: sanitizedQuestions,
    },
    currentAttemptId: existingAttempt?.id || null,
    initialAnswers,
    remainingSeconds,
    effectiveDeadline: effectiveDeadline?.toISOString() ?? null,
    enrollmentStatus: enrollment.status,
    attemptsUsed: completedCount,
    maxAttempts: effectiveAttemptsMax,
  };
}

/**
 * Atomically finalises an unsubmitted attempt using ONLY its already-saved answers.
 * Used for late submits (after grace period), abandoned expired attempts, and the
 * scheduled expiry cron job.
 */
export async function finalizeSavedAttempt(attemptId: string, clerkUserId: string, submittedAt: Date) {
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: { id: attemptId, userId: clerkUserId },
    include: {
      assessment: {
        include: {
          questions: {
            orderBy: { order: 'asc' },
            include: {
              questionOptions: { orderBy: { order: 'asc' } },
            },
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
      },
    },
  });
  if (!attempt || attempt.submittedAt) return attempt;

  // Guard: never prematurely finalise an attempt that still has an active retake window
  const enrollment = await getStudentCourseEnrollment(clerkUserId, attempt.assessment.courseId);
  const { window: effectiveWindow } = resolveEffectiveAssessmentWindow(
    attempt.assessment,
    attempt.assessment.retakeWindows,
    {
      clerkUserId,
      enrollmentStatus: enrollment?.status ?? null,
      now: submittedAt,
    },
  );
  const windowCheck = checkAssessmentWindow(effectiveWindow, submittedAt, 'submit', attempt.startedAt);
  if (windowCheck.allowed) {
    return attempt;
  }

  const answersMap = (attempt.answers as Record<string, StoredAnswer> | null) || {};
  const timeSpent = Math.max(0, Math.floor((submittedAt.getTime() - attempt.startedAt.getTime()) / 1000));
  const answerList = Object.entries(answersMap).map(([questionId, value]) => ({
    questionId,
    selectedOptionId: value.selectedOptionId,
    textAnswer: value.textAnswer,
    numericAnswer: value.numericAnswer,
    matchingAnswer: value.matchingAnswer,
  }));

  const result = gradeAssessment({
    questions: attempt.assessment.questions,
    answers: answerList,
    passingScore: attempt.assessment.passingScore,
    passMarkOverride: attempt.assessment.passMarkOverride,
  });

  await prisma.assessmentAttempt.updateMany({
    where: { id: attemptId, userId: clerkUserId, submittedAt: null, autoSubmitted: false },
    data: {
      submittedAt,
      autoSubmitted: true,
      timeSpent,
      score: result.needsManualGrading ? null : result.score,
      totalPoints: result.totalPoints,
      percentage: result.needsManualGrading ? null : result.percentage,
      passed: result.needsManualGrading ? null : result.passed,
      gradeLetter: result.needsManualGrading ? null : result.gradeLetter,
      gradePoints: result.needsManualGrading ? null : result.gradePoints,
      graderVersion: result.graderVersion,
      gradedAt: result.needsManualGrading ? null : submittedAt,
    },
  });

  return prisma.assessmentAttempt.findUnique({ where: { id: attemptId } });
}

export async function startAttempt(assessmentId: string) {
  const user = await requireStudent();
  if (needsRealName(user)) {
    throw new Error(REAL_NAME_ASSESSMENT_MESSAGE);
  }

  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    include: {
      course: { select: { id: true, programme: { select: { institutionId: true } } } },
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
  if (!assessment) throw new Error('Assessment not found');

  const enrollment = await getStudentCourseEnrollment(user.clerkId, assessment.courseId);
  if (!enrollment) {
    throw new Error('You must be enrolled in this course to start this assessment.');
  }

  const now = new Date();
  const { window: effectiveWindow, extraAttempts } = resolveEffectiveAssessmentWindow(
    assessment,
    assessment.retakeWindows,
    { clerkUserId: user.clerkId, enrollmentStatus: enrollment.status, now },
  );

  assertAssessmentAccessible(user, {
    ...assessment,
    openAt: effectiveWindow.openAt ?? null,
    closeAt: effectiveWindow.closeAt ?? null,
  });

  // Finalise any abandoned expired attempt first so attemptsMax is accurate
  const openAttempt = await prisma.assessmentAttempt.findFirst({
    where: { assessmentId, userId: user.clerkId, submittedAt: null, autoSubmitted: false },
  });
  if (openAttempt) {
    const windowCheck = checkAssessmentWindow(effectiveWindow, now, 'submit', openAttempt.startedAt);
    if (!windowCheck.allowed && windowCheck.expired) {
      await finalizeSavedAttempt(openAttempt.id, user.clerkId, now);
    }
  }

  const effectiveAttemptsMax = assessment.attemptsMax + extraAttempts;

  // Count-check + create inside a Serializable transaction so concurrent calls
  // cannot both pass the attemptsMax check and exceed it.
  try {
    const attempt = await prisma.$transaction(async (tx) => {
      const completedCount = await tx.assessmentAttempt.count({
        where: { assessmentId, userId: user.clerkId, submittedAt: { not: null } },
      });
      const existingAttempt = await tx.assessmentAttempt.findFirst({
        where: { assessmentId, userId: user.clerkId, submittedAt: null, autoSubmitted: false },
      });
      if (existingAttempt) return existingAttempt;
      if (completedCount >= effectiveAttemptsMax) {
        throw new Error('Maximum attempts reached');
      }
      const startCheck = checkAssessmentWindow(effectiveWindow, now, 'start');
      if (!startCheck.allowed) {
        throw new Error(startCheck.reason);
      }
      const maxAttempt = await tx.assessmentAttempt.findFirst({
        where: { assessmentId, userId: user.clerkId },
        orderBy: { attemptNumber: 'desc' },
        select: { attemptNumber: true },
      });
      const attemptNumber = (maxAttempt?.attemptNumber ?? 0) + 1;
      return tx.assessmentAttempt.create({
        data: { assessmentId, userId: user.clerkId, attemptNumber },
      });
    }, { isolationLevel: 'Serializable' });

    return {
      attemptId: attempt.id,
      startedAt: attempt.startedAt.toISOString(),
      remainingSeconds: computeRemainingSeconds(effectiveWindow, now, attempt.startedAt),
      effectiveDeadline: computeEffectiveDeadline(effectiveWindow, attempt.startedAt)?.toISOString() ?? null,
    };
  } catch (err) {
    // Serialization failure: a concurrent transaction won — return its in-progress attempt if any.
    const existingAttempt = await prisma.assessmentAttempt.findFirst({
      where: { assessmentId, userId: user.clerkId, submittedAt: null, autoSubmitted: false },
    });
    if (existingAttempt) {
      return {
        attemptId: existingAttempt.id,
        startedAt: existingAttempt.startedAt.toISOString(),
        remainingSeconds: computeRemainingSeconds(effectiveWindow, now, existingAttempt.startedAt),
        effectiveDeadline: computeEffectiveDeadline(effectiveWindow, existingAttempt.startedAt)?.toISOString() ?? null,
      };
    }
    throw err;
  }
}

export async function saveAnswer(rawInput: unknown) {
  const user = await requireUser();
  const input = saveAnswerSchema.parse(rawInput);

  // Verify ownership and load assessment window + retake windows so late writes cannot overwrite saved work
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: {
      id: input.attemptId,
      userId: user.clerkId,
    },
    include: {
      assessment: {
        select: {
          courseId: true,
          openAt: true,
          closeAt: true,
          dueDate: true,
          timeLimit: true,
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
      },
    },
  });
  if (!attempt) throw new Error('Attempt not found');
  if (attempt.submittedAt || attempt.autoSubmitted) throw new Error('Attempt already submitted');

  const now = new Date();
  const enrollment = await getStudentCourseEnrollment(user.clerkId, attempt.assessment.courseId);
  const { window: effectiveWindow } = resolveEffectiveAssessmentWindow(
    attempt.assessment,
    attempt.assessment.retakeWindows,
    { clerkUserId: user.clerkId, enrollmentStatus: enrollment?.status ?? null, now },
  );
  const windowCheck = checkAssessmentWindow(effectiveWindow, now, 'submit', attempt.startedAt);
  if (!windowCheck.allowed) {
    throw new Error(windowCheck.reason);
  }

  // Store answer in the attempt's JSON answers field
  const currentAnswers = (attempt.answers as Record<string, StoredAnswer> | null) || {};
  currentAnswers[input.questionId] = {
    selectedOptionId: input.selectedOptionId,
    textAnswer: input.textAnswer,
    numericAnswer: input.numericAnswer,
    matchingAnswer: input.matchingAnswer,
    answeredAt: now.toISOString(),
  };

  await prisma.assessmentAttempt.update({
    where: { id: input.attemptId },
    data: { answers: currentAnswers },
  });

  return { success: true, savedAt: now.toISOString() };
}

export async function submitAttempt(attemptId: string) {
  const user = await requireUser();

  // Verify ownership
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: {
      id: attemptId,
      userId: user.clerkId,
    },
    include: {
      assessment: {
        include: {
          questions: {
            orderBy: { order: 'asc' },
            include: {
              questionOptions: { orderBy: { order: 'asc' } },
            },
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
      },
    },
  });
  if (!attempt) throw new Error('Attempt not found');
  if (attempt.submittedAt || attempt.autoSubmitted) throw new Error('Attempt already submitted');

  const answersMap = (attempt.answers as Record<string, StoredAnswer> | null) || {};
  const submittedAt = new Date();
  const timeSpent = Math.max(0, Math.floor((submittedAt.getTime() - attempt.startedAt.getTime()) / 1000));

  const enrollment = await getStudentCourseEnrollment(user.clerkId, attempt.assessment.courseId);
  const { window: effectiveWindow } = resolveEffectiveAssessmentWindow(
    attempt.assessment,
    attempt.assessment.retakeWindows,
    { clerkUserId: user.clerkId, enrollmentStatus: enrollment?.status ?? null, now: submittedAt },
  );

  const windowCheck = checkAssessmentWindow(effectiveWindow, submittedAt, 'submit', attempt.startedAt);
  if (!windowCheck.allowed && !windowCheck.expired) {
    throw new Error(windowCheck.reason);
  }
  const isLateFinalization = !windowCheck.allowed && Boolean(windowCheck.expired);

  const answerList = Object.entries(answersMap).map(([questionId, value]) => ({
    questionId,
    selectedOptionId: value.selectedOptionId,
    textAnswer: value.textAnswer,
    numericAnswer: value.numericAnswer,
    matchingAnswer: value.matchingAnswer,
  }));

  // Grade the attempt using the shared grading adapter (MU scale, all question types)
  const result = gradeAssessment({
    questions: attempt.assessment.questions,
    answers: answerList,
    passingScore: attempt.assessment.passingScore,
    passMarkOverride: attempt.assessment.passMarkOverride,
  });

  // Atomic claim: only the first concurrent submit transitions submittedAt null -> set.
  const claim = await prisma.assessmentAttempt.updateMany({
    where: { id: attemptId, userId: user.clerkId, submittedAt: null, autoSubmitted: false },
    data: {
      submittedAt,
      ...(isLateFinalization ? { autoSubmitted: true } : {}),
      timeSpent,
      score: result.needsManualGrading ? null : result.score,
      totalPoints: result.totalPoints,
      percentage: result.needsManualGrading ? null : result.percentage,
      passed: result.needsManualGrading ? null : result.passed,
      gradeLetter: result.needsManualGrading ? null : result.gradeLetter,
      gradePoints: result.needsManualGrading ? null : result.gradePoints,
      graderVersion: result.graderVersion,
      gradedAt: result.needsManualGrading ? null : submittedAt,
    },
  });
  if (claim.count === 0) throw new Error('Attempt already submitted');
  const updatedAttempt = await prisma.assessmentAttempt.findUniqueOrThrow({ where: { id: attemptId } });

  revalidatePath('/assessments');
  return {
    attemptId,
    score: updatedAttempt.score,
    totalPoints: updatedAttempt.totalPoints,
    percentage: updatedAttempt.percentage,
    gradeLetter: updatedAttempt.gradeLetter,
    gradePoints: updatedAttempt.gradePoints,
    graderVersion: updatedAttempt.graderVersion,
    needsManualGrading: result.needsManualGrading,
    autoSubmitted: updatedAttempt.autoSubmitted,
    lateFinalized: isLateFinalization,
    passed: updatedAttempt.passed,
  };
}

export async function getAttemptResult(attemptId: string) {
  const user = await requireUser();

  const attempt = await prisma.assessmentAttempt.findFirst({
    where: {
      id: attemptId,
      userId: user.clerkId,
    },
    include: {
      normalizedAnswers: {
        select: {
          questionId: true,
          pointsEarned: true,
          isCorrect: true,
          feedback: true,
        },
      },
      assessment: {
        include: {
          questions: {
            orderBy: { order: 'asc' },
            include: {
              questionOptions: { orderBy: { order: 'asc' } },
            },
          },
        },
      },
    },
  });
  if (!attempt) throw new Error('Attempt not found');
  if (!attempt.submittedAt) throw new Error('Attempt not yet submitted');

  const showAnswers = canRevealAnswers(attempt.assessment, attempt);
  const questions = showAnswers
    ? attempt.assessment.questions
    : attempt.assessment.questions.map(
        (q) =>
          stripQuestionAnswerKey(
            q as unknown as Record<string, unknown>
          ) as unknown as typeof q
      );

  const normalizedByQuestion: Record<
    string,
    { pointsEarned: number | null; isCorrect: boolean | null; feedback: string | null }
  > = {};
  for (const ans of attempt.normalizedAnswers ?? []) {
    normalizedByQuestion[ans.questionId] = {
      pointsEarned: ans.pointsEarned,
      isCorrect: ans.isCorrect,
      feedback: ans.feedback,
    };
  }

  return {
    attempt: {
      id: attempt.id,
      score: attempt.score,
      totalPoints: attempt.totalPoints,
      percentage: attempt.percentage,
      passed: attempt.passed,
      gradeLetter: attempt.gradeLetter,
      gradePoints: attempt.gradePoints,
      feedback: attempt.feedback,
      timeSpent: attempt.timeSpent,
      submittedAt: attempt.submittedAt,
    },
    assessment: {
      ...attempt.assessment,
      questions,
    },
    answers: (attempt.answers as Record<string, StoredAnswer> | null) || {},
    normalizedByQuestion,
    showAnswers,
  };
}

export async function getStudentAssessments() {
  const user = await requireStudent();

  const assessments = await prisma.assessment.findMany({
    where: {
      isPublished: true,
      // Tenant-scoped: only this student's institution (fail closed above when unset)
      course: { programme: { institutionId: user.institutionId } },
    },
    include: {
      questions: { select: { id: true, points: true } },
      attempts: {
        where: { userId: user.clerkId },
        select: { id: true, score: true, totalPoints: true, percentage: true, submittedAt: true, passed: true },
        orderBy: { submittedAt: 'desc' },
      },
      course: { select: { code: true, title: true } },
    },
  });

  return assessments.map((a) => {
    const totalPoints = a.questions.reduce((sum, q) => sum + q.points, 0);
    const countingAttempt = pickCountingAttemptForStudent(a.attempts, a.keepBestScore, totalPoints);
    return {
      id: a.id,
      title: a.title,
      description: a.description,
      type: a.type,
      mode: a.mode,
      timeLimit: a.timeLimit,
      attemptsMax: a.attemptsMax,
      keepBestScore: a.keepBestScore,
      attemptsUsed: a.attempts.length,
      lastAttempt: a.attempts[0] || null,
      countingAttempt,
      course: a.course,
      totalQuestions: a.questions.length,
      totalPoints,
    };
  });
}
