'use server';

// Attempt server actions — for students to take assessments
import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { type AnswerInput } from '@/lib/assessment/grader';
import { gradeAssessment } from '@/lib/grade-assessment';
import { checkAssessmentWindow } from '@/lib/assessment/window';

type StoredAnswer = Partial<AnswerInput> & { answeredAt?: string };
import { canRevealAnswers, sanitizeOptionsJson, stripQuestionAnswerKey } from '@/lib/assessment/reveal-policy';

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
          points: true,
          order: true,
        },
      },
      course: { select: { code: true, title: true, programme: { select: { institutionId: true } } } },
    },
  });

  if (!assessment) throw new Error('Assessment not found');
  assertAssessmentAccessible(user, assessment);

  // Check if user already has an in-progress attempt
  const existingAttempt = await prisma.assessmentAttempt.findFirst({
    where: {
      assessmentId,
      userId: user.clerkId,
      submittedAt: null,
    },
  });

  // Check attempt count
  const completedCount = await prisma.assessmentAttempt.count({
    where: {
      assessmentId,
      userId: user.clerkId,
      submittedAt: { not: null },
    },
  });

  if (completedCount >= assessment.attemptsMax && !existingAttempt) {
    throw new Error('Maximum attempts reached');
  }

  // Sanitize questions — strip answer markers (`isCorrect`) while keeping option text & IDs
  const sanitizedQuestions = assessment.questions.map((q) => ({
    ...q,
    options: sanitizeOptionsJson(q.options),
  }));

  const rawSaved = existingAttempt?.answers;
  const initialAnswers =
    rawSaved && typeof rawSaved === 'object' && !Array.isArray(rawSaved)
      ? (rawSaved as Record<string, Record<string, unknown>>)
      : {};

  return {
    assessment: {
      ...assessment,
      questions: sanitizedQuestions,
    },
    currentAttemptId: existingAttempt?.id || null,
    initialAnswers,
    attemptsUsed: completedCount,
    maxAttempts: assessment.attemptsMax,
  };
}

export async function startAttempt(assessmentId: string) {
  const user = await requireStudent();

  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    include: { course: { select: { programme: { select: { institutionId: true } } } } },
  });
  if (!assessment) throw new Error('Assessment not found');
  assertAssessmentAccessible(user, assessment);

  // Count-check + create inside a Serializable transaction so concurrent calls
  // cannot both pass the attemptsMax check and exceed it.
  try {
    return await prisma.$transaction(async (tx) => {
      const completedCount = await tx.assessmentAttempt.count({
        where: { assessmentId, userId: user.clerkId, submittedAt: { not: null } },
      });
      if (completedCount >= assessment.attemptsMax) {
        throw new Error('Maximum attempts reached');
      }
      const existingAttempt = await tx.assessmentAttempt.findFirst({
        where: { assessmentId, userId: user.clerkId, submittedAt: null },
      });
      if (existingAttempt) return { attemptId: existingAttempt.id };
      const attempt = await tx.assessmentAttempt.create({
        data: { assessmentId, userId: user.clerkId },
      });
      return { attemptId: attempt.id };
    }, { isolationLevel: 'Serializable' });
  } catch (err) {
    // Serialization failure: a concurrent transaction won — return its in-progress attempt if any.
    const existingAttempt = await prisma.assessmentAttempt.findFirst({
      where: { assessmentId, userId: user.clerkId, submittedAt: null },
    });
    if (existingAttempt) return { attemptId: existingAttempt.id };
    throw err;
  }
}

export async function saveAnswer(rawInput: unknown) {
  const user = await requireUser();
  const input = saveAnswerSchema.parse(rawInput);

  // Verify ownership
  const attempt = await prisma.assessmentAttempt.findFirst({
    where: {
      id: input.attemptId,
      userId: user.clerkId,
    },
  });
  if (!attempt) throw new Error('Attempt not found');
  if (attempt.submittedAt) throw new Error('Attempt already submitted');

  // Store answer in the attempt's JSON answers field
  const currentAnswers = (attempt.answers as Record<string, StoredAnswer> | null) || {};
  currentAnswers[input.questionId] = {
    selectedOptionId: input.selectedOptionId,
    textAnswer: input.textAnswer,
    numericAnswer: input.numericAnswer,
    matchingAnswer: input.matchingAnswer,
    answeredAt: new Date().toISOString(),
  };

  await prisma.assessmentAttempt.update({
    where: { id: input.attemptId },
    data: { answers: currentAnswers },
  });

  return { success: true, savedAt: new Date().toISOString() };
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
        },
      },
    },
  });
  if (!attempt) throw new Error('Attempt not found');
  if (attempt.submittedAt) throw new Error('Attempt already submitted');

  const answersMap = (attempt.answers as Record<string, StoredAnswer> | null) || {};
  const submittedAt = new Date();
  const timeSpent = Math.floor((submittedAt.getTime() - attempt.startedAt.getTime()) / 1000);

  const windowCheck = checkAssessmentWindow(attempt.assessment, submittedAt, 'submit', attempt.startedAt);
  if (!windowCheck.allowed) {
    throw new Error(windowCheck.reason);
  }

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
    where: { id: attemptId, userId: user.clerkId, submittedAt: null },
    data: {
      submittedAt,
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

  return {
    attempt: {
      id: attempt.id,
      score: attempt.score,
      totalPoints: attempt.totalPoints,
      percentage: attempt.percentage,
      passed: attempt.passed,
      timeSpent: attempt.timeSpent,
      submittedAt: attempt.submittedAt,
    },
    assessment: {
      ...attempt.assessment,
      questions,
    },
    answers: (attempt.answers as Record<string, StoredAnswer> | null) || {},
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
        select: { id: true, score: true, percentage: true, submittedAt: true, passed: true },
        orderBy: { submittedAt: 'desc' },
      },
      course: { select: { code: true, title: true } },
    },
  });

  return assessments.map((a) => ({
    id: a.id,
    title: a.title,
    description: a.description,
    type: a.type,
    mode: a.mode,
    timeLimit: a.timeLimit,
    attemptsMax: a.attemptsMax,
    attemptsUsed: a.attempts.length,
    lastAttempt: a.attempts[0] || null,
    course: a.course,
    totalQuestions: a.questions.length,
    totalPoints: a.questions.reduce((sum, q) => sum + q.points, 0),
  }));
}
