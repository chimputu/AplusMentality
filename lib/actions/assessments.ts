'use server';

// Assessment server actions — admin only
// CRUD for assessments with question management
import { auth } from '@clerk/nextjs/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { AssessmentType, AssessmentMode, LiveStatus, ResultReveal } from '../../generated/prisma/client';

// ============================================
// Internal Helpers
// ============================================

async function requireAdmin() {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) throw new Error('User not found');

  if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
    throw new Error('Admin access required');
  }
  if (user.role === 'ADMIN' && !user.institutionId) {
    throw new Error('Admin must be assigned to an institution.');
  }
  return user;
}

/**
 * Enforce tenant isolation on assessments: ensure the assessment's course
 * belongs to the admin's institution. SUPER_ADMIN bypasses this check.
 */
async function requireAssessmentInScope(adminUser: Awaited<ReturnType<typeof requireAdmin>>, assessmentId: string) {
  if (adminUser.role === 'SUPER_ADMIN') return;

  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    include: {
      course: {
        select: {
          programme: { select: { institutionId: true } },
        },
      },
    },
  });
  if (!assessment) throw new Error('Assessment not found');
  const courseInstitutionId = assessment.course?.programme?.institutionId;
  if (courseInstitutionId !== adminUser.institutionId) {
    throw new Error('Unauthorized: You can only manage assessments in your own university.');
  }
}

async function assertCourseInScope(adminUser: Awaited<ReturnType<typeof requireAdmin>>, courseId: string) {
  if (adminUser.role === 'SUPER_ADMIN') return;
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: { programme: { select: { institutionId: true } } },
  });
  if (!course) throw new Error('Course not found');
  if (course.programme?.institutionId !== adminUser.institutionId) {
    throw new Error('Unauthorized: Course belongs to another university.');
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
  shuffleQs: z.boolean().default(false),
  showAnswersAfter: z.nativeEnum(ResultReveal).default('IMMEDIATELY'),
  isPublished: z.boolean().default(false),
  // External form fields
  embedUrl: z.string().optional().nullable(),
  formUrl: z.string().optional().nullable(),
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

  // Tenant isolation: ADMIN can only see assessments in their own institution
  if (adminUser.role === 'ADMIN') {
    where.course = {
      programme: { institutionId: adminUser.institutionId },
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

  // Tenant isolation: verify the course belongs to the admin's institution
  if (admin.role === 'ADMIN') {
    const course = await prisma.course.findUnique({
      where: { id: input.courseId },
      include: { programme: { select: { institutionId: true } } },
    });
    if (!course) throw new Error('Course not found');
    if (course.programme?.institutionId !== admin.institutionId) {
      throw new Error('Unauthorized: You can only create assessments in your own university.');
    }
  }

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
      attemptsMax: input.attemptsMax,
      shuffleQs: input.shuffleQs,
      showAnswersAfter: input.showAnswersAfter,
      isPublished: input.isPublished,
      embedUrl: input.embedUrl,
      formUrl: input.formUrl,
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
      attemptsMax: input.attemptsMax,
      shuffleQs: input.shuffleQs,
      showAnswersAfter: input.showAnswersAfter,
      isPublished: input.isPublished,
      embedUrl: input.embedUrl,
      formUrl: input.formUrl,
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
