'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';
import { RESOURCE_TYPES, getStudentCourseProgress, type ResourceType } from '@/lib/progress';

export type UpdateProgressResult =
  | { ok: true; completedItems: number; totalItems: number; percentage: number; isCompleted: boolean }
  | { ok: false; error: string };

const updateSchema = z.object({
  courseId: z.string().min(1),
  resourceId: z.string().min(1),
  resourceType: z.enum(RESOURCE_TYPES),
  isCompleted: z.boolean().optional(),
  progressPct: z.coerce.number().int().min(0).max(100).optional(),
});

/** Videos auto-complete at >=85% watched (unless explicitly toggled off). */
function resolveCompletion(type: ResourceType, isCompleted: boolean | undefined, pct: number): boolean {
  if (isCompleted !== undefined) return isCompleted;
  if (type === 'VIDEO') return pct >= 85;
  return pct >= 100;
}

async function assertResourceInCourse(type: ResourceType, resourceId: string, courseId: string): Promise<boolean> {
  const where = { id: resourceId, courseId };
  switch (type) {
    case 'VIDEO':
      return !!(await prisma.video.findFirst({ where, select: { id: true } }));
    case 'SLIDE':
      return !!(await prisma.lectureSlide.findFirst({ where, select: { id: true } }));
    case 'QUIZ':
      return !!(await prisma.quiz.findFirst({ where, select: { id: true } }));
    case 'TEST':
      return !!(await prisma.test.findFirst({ where, select: { id: true } }));
    case 'ASSIGNMENT':
      return !!(await prisma.assignment.findFirst({ where, select: { id: true } }));
    case 'PAST_PAPER':
      return !!(await prisma.pastPaper.findFirst({ where, select: { id: true } }));
    case 'ASSESSMENT':
      return !!(await prisma.assessment.findFirst({ where, select: { id: true } }));
  }
}

/**
 * Upsert a ResourceProgress row for the signed-in student and return the
 * recomputed course summary. resourceId must belong to the given course
 * (closes IDOR: a well-formed id from another course is rejected).
 */
export async function updateResourceProgressAction(input: unknown): Promise<UpdateProgressResult> {
  const auth = await getAuthUser(['STUDENT']);
  if (!auth) return { ok: false, error: 'Your session has expired. Please sign in again.' };

  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid progress update.' };
  const { courseId, resourceId, resourceType, isCompleted, progressPct } = parsed.data;

  if (!(await assertResourceInCourse(resourceType, resourceId, courseId))) {
    return { ok: false, error: 'That resource was not found in this course.' };
  }

  const pct = progressPct ?? 0;
  const completed = resolveCompletion(resourceType, isCompleted, pct);

  try {
    await prisma.resourceProgress.upsert({
      where: { userId_resourceId_resourceType: { userId: auth.userId, resourceId, resourceType } },
      create: {
        userId: auth.userId,
        courseId,
        resourceId,
        resourceType,
        isCompleted: completed,
        progressPct: completed ? 100 : pct,
        completedAt: completed ? new Date() : null,
      },
      update: {
        courseId,
        isCompleted: completed,
        progressPct: completed ? 100 : pct,
        completedAt: completed ? new Date() : null,
      },
    });
  } catch (err) {
    console.error('[updateResourceProgressAction]', err);
    return { ok: false, error: 'Could not save your progress. Please try again.' };
  }

  const summary = await getStudentCourseProgress(auth.userId, courseId);
  revalidatePath('/dashboard');
  revalidatePath('/student');
  revalidatePath(`/student/courses/${courseId}`);
  revalidatePath('/admin');
  revalidatePath('/lecturer');
  revalidatePath('/tutor');

  return {
    ok: true,
    completedItems: summary.completedItems,
    totalItems: summary.totalItems,
    percentage: summary.percentage,
    isCompleted: completed,
  };
}
