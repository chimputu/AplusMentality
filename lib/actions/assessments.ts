'use server';

// Assessment server actions — admin only
// CRUD for assessments with question management
import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { AssessmentType, AssessmentMode, LiveStatus, ResultReveal } from '../../generated/prisma/client';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { extractGoogleFormId, extractPrefillEntryId } from '@/lib/integrations/google-forms';

// ============================================
// Internal Helpers
// ============================================

async function requireAdmin() {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) throw new Error('User not found');

  if (
    user.role !== 'ADMIN' &&
    user.role !== 'SUPER_ADMIN' &&
    user.role !== 'TUTOR' &&
    user.role !== 'LECTURER'
  ) {
    throw new Error('Staff access required');
  }
  if (user.role === 'ADMIN' && !user.institutionId) {
    throw new Error('Admin must be assigned to an institution.');
  }
  return user;
}

/**
 * Enforce tenant isolation and tutor ownership on assessments.
 * SUPER_ADMIN bypasses; ADMIN is scoped to institution; TUTOR/LECTURER must
 * be the assigned primary tutor of the assessment's course.
 */
async function requireAssessmentInScope(adminUser: Awaited<ReturnType<typeof requireAdmin>>, assessmentId: string) {
  if (adminUser.role === 'SUPER_ADMIN') return;

  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: { courseId: true },
  });
  if (!assessment) throw new Error('Assessment not found');
  if (!assessment.courseId) {
    throw new Error('Unauthorized: Only platform admins can manage unassigned assessments.');
  }
  const access = await checkCourseManageAccess({ role: adminUser.role, user: adminUser }, assessment.courseId);
  if (!access.allowed) {
    throw new Error(
      access.reason === 'not_found'
        ? 'Course not found'
        : 'Unauthorized: You can only manage assessments for courses you manage.',
    );
  }
}

async function assertCourseInScope(adminUser: Awaited<ReturnType<typeof requireAdmin>>, courseId: string) {
  const access = await checkCourseManageAccess({ role: adminUser.role, user: adminUser }, courseId);
  if (!access.allowed) {
    throw new Error(
      access.reason === 'not_found'
        ? 'Course not found'
        : 'Unauthorized: You can only manage assessments for courses you manage.',
    );
  }
}

async function assertQuestionsInScope(adminUser: Awaited<ReturnType<typeof requireAdmin>>, questionIds: string[]) {
  if (adminUser.role === 'SUPER_ADMIN' || questionIds.length === 0) return;
  const questions = await prisma.question.findMany({
    where: { id: { in: questionIds } },
    select: {
      id: true,
      courseId: true,
      assessment: { select: { course: { select: { programme: { select: { institutionId: true } } } } } },
    },
  });
  if (questions.length !== questionIds.length) throw new Error('Question not found');
  // Question has a bare courseId scalar (no relation) — resolve its institution directly.
  const courseIds = [...new Set(questions.map((q) => q.courseId).filter((id): id is string => Boolean(id)))];
  const courses = courseIds.length
    ? await prisma.course.findMany({
        where: { id: { in: courseIds } },
        select: { id: true, programme: { select: { institutionId: true } } },
      })
    : [];
  const courseInstitutionById = new Map(courses.map((c) => [c.id, c.programme?.institutionId ?? null]));
  for (const q of questions) {
    const institutionId = (q.courseId ? courseInstitutionById.get(q.courseId) : undefined)
      ?? q.assessment?.course?.programme?.institutionId;
    if (institutionId !== adminUser.institutionId) {
      throw new Error('Unauthorized: Question belongs to another university.');
    }
  }
}

// ============================================
// Schemas
// ============================================

const assessmentSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().optional(),
  type: z.nativeEnum(AssessmentType),
  courseId: z.string(),
  mode: z.nativeEnum(AssessmentMode).default('NATIVE'),
  timeLimit: z.number().int().positive().optional(),
  openAt: z.coerce.date().optional().nullable(),
  closeAt: z.coerce.date().optional().nullable(),
  attemptsMax: z.number().int().min(1).default(1),
  keepBestScore: z.boolean().default(true),
  shuffleQs: z.boolean().default(false),
  showAnswersAfter: z.nativeEnum(ResultReveal).default('IMMEDIATELY'),
  isPublished: z.boolean().default(false),
  // External form fields
  embedUrl: z.string().optional().nullable(),
  formUrl: z.string().optional().nullable(),
  googleFormId: z.string().optional().nullable(),
  googleFormEditUrl: z.string().optional().nullable(),
  googleFormPrefillUrl: z.string().optional().nullable(),
  googleFormPrefillEntryId: z.string().optional().nullable(),
  // Uploaded paper fields
  maxGrade: z.number().positive().optional(),
  allowedFileTypes: z.array(z.string()).optional(),
  maxFileSizeMb: z.number().int().min(1).max(100).optional(),
  // Question IDs for native assessments
  questionIds: z.array(z.string()).optional(),
});

// ============================================
// Server Actions
// ============================================

export async function listAssessments(filters?: {
  search?: string;
  type?: string;
  published?: boolean;
  courseId?: string;
}) {
  const adminUser = await requireAdmin();

  const where: Record<string, unknown> = {};

  // Tenant isolation & tutor scoping
  if (adminUser.role === 'ADMIN') {
    where.course = {
      programme: { institutionId: adminUser.institutionId },
    };
  } else if (adminUser.role === 'TUTOR' || adminUser.role === 'LECTURER') {
    const tutor = await prisma.tutor.findFirst({
      where: { userId: adminUser.id, isActive: true },
      select: { id: true },
    });
    if (!tutor) return [];
    where.course = {
      tutorId: tutor.id,
      ...(adminUser.institutionId ? { programme: { institutionId: adminUser.institutionId } } : {}),
    };
  }

  if (filters?.search) {
    where.title = { contains: filters.search, mode: 'insensitive' };
  }
  if (filters?.type) {
    where.type = filters.type;
  }
  if (filters?.published !== undefined) {
    where.isPublished = filters.published;
  }
  if (filters?.courseId) {
    where.courseId = filters.courseId;
  }

  return prisma.assessment.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      questions: { select: { id: true, type: true, points: true }, take: 10 },
      attempts: { select: { id: true } },
      course: { select: { code: true, title: true } },
    },
  });
}

export async function getAssessment(id: string) {
  const adminUser = await requireAdmin();
  await requireAssessmentInScope(adminUser, id);

  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: {
      questions: {
        orderBy: { order: 'asc' },
        include: {
          questionOptions: { orderBy: { order: 'asc' } },
        },
      },
      attempts: {
        select: {
          id: true,
          userId: true,
          user: { select: { firstName: true, email: true } },
          score: true,
          totalPoints: true,
          percentage: true,
          submittedAt: true,
        },
      },
      course: { select: { code: true, title: true } },
    },
  });

  if (!assessment) throw new Error('Assessment not found');
  return assessment;
}

export async function createAssessment(rawInput: unknown) {
  const admin = await requireAdmin();

  const input = assessmentSchema.parse(rawInput);

  // Enforce tenant isolation for admins and assigned-course ownership for tutors
  await assertCourseInScope(admin, input.courseId);

  const resolvedGoogleFormId =
    extractGoogleFormId(input.googleFormId) ??
    extractGoogleFormId(input.googleFormEditUrl) ??
    extractGoogleFormId(input.formUrl);
  const resolvedPrefillEntryId =
    extractPrefillEntryId(input.googleFormPrefillEntryId) ??
    extractPrefillEntryId(input.googleFormPrefillUrl);

  const assessment = await prisma.assessment.create({
    data: {
      title: input.title,
      description: input.description,
      type: input.type,
      courseId: input.courseId,
      mode: input.mode,
      liveStatus: input.isPublished ? 'OPEN' : 'DRAFT',
      timeLimit: input.timeLimit,
      openAt: input.openAt,
      closeAt: input.closeAt,
      maxGrade: input.maxGrade ?? 100,
      allowedFileTypes: input.allowedFileTypes,
      maxFileSizeMb: input.maxFileSizeMb ?? 15,
      attemptsMax: input.attemptsMax,
      keepBestScore: input.keepBestScore,
      shuffleQs: input.shuffleQs,
      showAnswersAfter: input.showAnswersAfter,
      isPublished: input.isPublished,
      embedUrl: input.embedUrl,
      formUrl: input.formUrl,
      googleFormId: resolvedGoogleFormId,
      googleFormEditUrl: input.googleFormEditUrl ?? null,
      googleFormPrefillEntryId: resolvedPrefillEntryId,
      createdBy: admin.clerkId,
    },
  });

  // For native assessments, copy questions from the bank — source questions must be in-scope
  if (input.questionIds?.length && input.mode === 'NATIVE') {
    await assertQuestionsInScope(admin, input.questionIds);
    const bankQuestions = await prisma.question.findMany({
      where: { id: { in: input.questionIds } },
    });
    await prisma.question.createMany({
      data: bankQuestions.map((bankQ, i) => ({
        assessmentId: assessment.id,
        order: (input.questionIds || []).indexOf(bankQ.id),
        type: bankQ.type,
        prompt: bankQ.prompt,
        imageUrl: bankQ.imageUrl,
        options: bankQ.options || undefined,
        correctId: bankQ.correctId,
        correctText: bankQ.correctText,
        points: bankQ.points,
        explanation: bankQ.explanation,
      })),
    });
  }

  revalidatePath('/admin/assessments');
  return { success: true, assessmentId: assessment.id };
}

export async function updateAssessment(id: string, rawInput: unknown) {
  const adminUser = await requireAdmin();
  await requireAssessmentInScope(adminUser, id);

  const input = assessmentSchema.partial().parse(rawInput);

  const existing = await prisma.assessment.findUnique({ where: { id } });
  if (!existing) throw new Error('Assessment not found');

  // Destination course must be in-scope (prevents moving an assessment into another tenant)
  if (input.courseId && input.courseId !== existing.courseId) {
    await assertCourseInScope(adminUser, input.courseId);
  }

  const shouldResolveFormId =
    input.googleFormId !== undefined ||
    input.googleFormEditUrl !== undefined ||
    input.formUrl !== undefined;
  const resolvedGoogleFormId = shouldResolveFormId
    ? extractGoogleFormId(input.googleFormId) ??
      extractGoogleFormId(input.googleFormEditUrl) ??
      extractGoogleFormId(input.formUrl) ??
      existing.googleFormId
    : undefined;

  const shouldResolveEntryId =
    input.googleFormPrefillEntryId !== undefined ||
    input.googleFormPrefillUrl !== undefined;
  const resolvedPrefillEntryId = shouldResolveEntryId
    ? extractPrefillEntryId(input.googleFormPrefillEntryId) ??
      extractPrefillEntryId(input.googleFormPrefillUrl) ??
      existing.googleFormPrefillEntryId
    : undefined;

  await prisma.assessment.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description,
      type: input.type,
      courseId: input.courseId,
      mode: input.mode,
      timeLimit: input.timeLimit,
      openAt: input.openAt,
      closeAt: input.closeAt,
      maxGrade: input.maxGrade,
      allowedFileTypes: input.allowedFileTypes,
      maxFileSizeMb: input.maxFileSizeMb,
      attemptsMax: input.attemptsMax,
      keepBestScore: input.keepBestScore,
      shuffleQs: input.shuffleQs,
      showAnswersAfter: input.showAnswersAfter,
      isPublished: input.isPublished,
      embedUrl: input.embedUrl,
      formUrl: input.formUrl,
      ...(input.googleFormEditUrl !== undefined ? { googleFormEditUrl: input.googleFormEditUrl } : {}),
      ...(resolvedGoogleFormId !== undefined ? { googleFormId: resolvedGoogleFormId } : {}),
      ...(resolvedPrefillEntryId !== undefined ? { googleFormPrefillEntryId: resolvedPrefillEntryId } : {}),
    },
  });

  revalidatePath('/admin/assessments');
  return { success: true };
}

export async function deleteAssessment(id: string) {
  const adminUser = await requireAdmin();
  await requireAssessmentInScope(adminUser, id);

  await prisma.assessment.delete({ where: { id } });

  revalidatePath('/admin/assessments');
  return { success: true };
}

export async function publishAssessment(id: string) {
  const adminUser = await requireAdmin();
  await requireAssessmentInScope(adminUser, id);

  await prisma.assessment.update({
    where: { id },
    data: { isPublished: true, liveStatus: 'OPEN' },
  });

  revalidatePath('/admin/assessments');
  return { success: true };
}

export async function unpublishAssessment(id: string) {
  const adminUser = await requireAdmin();
  await requireAssessmentInScope(adminUser, id);

  await prisma.assessment.update({
    where: { id },
    data: { isPublished: false, liveStatus: 'DRAFT' },
  });

  revalidatePath('/admin/assessments');
  return { success: true };
}

export async function addQuestionToAssessment(assessmentId: string, questionId: string) {
  const adminUser = await requireAdmin();
  await requireAssessmentInScope(adminUser, assessmentId);

  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    include: { questions: { orderBy: { order: 'asc' } } },
  });
  if (!assessment) throw new Error('Assessment not found');

  const maxOrder = assessment.questions.reduce((max, q) => Math.max(max, q.order), -1);

  // Copy from bank question — source question must be in-scope (answer keys included)
  await assertQuestionsInScope(adminUser, [questionId]);
  const bankQuestion = await prisma.question.findUnique({
    where: { id: questionId },
  });
  if (!bankQuestion) throw new Error('Question not found');
  if (bankQuestion.type === 'FILE_UPLOAD') {
    throw new Error('File upload questions are temporarily disabled until private file uploads are enabled.');
  }

  await prisma.question.create({
    data: {
      assessmentId,
      order: maxOrder + 1,
      type: bankQuestion.type,
      prompt: bankQuestion.prompt,
      imageUrl: bankQuestion.imageUrl,
      options: bankQuestion.options || undefined,
      correctId: bankQuestion.correctId,
      correctText: bankQuestion.correctText,
      acceptedAnswers: bankQuestion.acceptedAnswers ?? undefined,
      correctNumber: bankQuestion.correctNumber,
      tolerance: bankQuestion.tolerance,
      matchingPairs: bankQuestion.matchingPairs ?? undefined,
      points: bankQuestion.points,
      explanation: bankQuestion.explanation,
    },
  });

  revalidatePath('/admin/assessments');
  return { success: true };
}

export async function removeQuestionFromAssessment(assessmentId: string, questionId: string) {
  const adminUser = await requireAdmin();
  await requireAssessmentInScope(adminUser, assessmentId);

  await prisma.question.deleteMany({
    where: {
      assessmentId,
      id: questionId,
    },
  });

  revalidatePath('/admin/assessments');
  return { success: true };
}

export async function reorderAssessmentQuestions(
  assessmentId: string,
  orderedQuestionIds: string[]
) {
  const adminUser = await requireAdmin();
  await requireAssessmentInScope(adminUser, assessmentId);

  for (let i = 0; i < orderedQuestionIds.length; i++) {
    await prisma.question.updateMany({
      where: {
        id: orderedQuestionIds[i],
        assessmentId,
      },
      data: { order: i },
    });
  }

  revalidatePath('/admin/assessments');
  return { success: true };
}
