import { prisma } from '@/lib/prisma';
import type { AuthResult } from '@/lib/auth';

export type CourseAccessResult =
  | { allowed: true; courseId: string; institutionId: string | null }
  | { allowed: false; reason: 'not_found' | 'forbidden' };

/**
 * Checks whether the authenticated user may manage content (modules/lessons)
 * for a given course.
 *
 * - SUPER_ADMIN: any course.
 * - ADMIN: courses in their own institution.
 * - TUTOR / LECTURER: courses in their own institution where they are the
 *   assigned primary tutor (`Course.tutorId === tutor.id`) with an active profile.
 */
export async function checkCourseManageAccess(
  auth: Pick<AuthResult, 'role' | 'user'>,
  courseId: string,
): Promise<CourseAccessResult> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      tutorId: true,
      programme: { select: { institutionId: true } },
    },
  });

  if (!course) {
    return { allowed: false, reason: 'not_found' };
  }

  const institutionId = course.programme?.institutionId ?? null;

  if (auth.role === 'SUPER_ADMIN') {
    return { allowed: true, courseId: course.id, institutionId };
  }

  if (auth.role === 'ADMIN') {
    if (auth.user.institutionId && institutionId === auth.user.institutionId) {
      return { allowed: true, courseId: course.id, institutionId };
    }
    return { allowed: false, reason: 'forbidden' };
  }

  if (auth.role === 'TUTOR' || auth.role === 'LECTURER') {
    if (auth.user.institutionId && institutionId && institutionId !== auth.user.institutionId) {
      return { allowed: false, reason: 'forbidden' };
    }
    if (!course.tutorId) {
      return { allowed: false, reason: 'forbidden' };
    }
    const tutor = await prisma.tutor.findFirst({
      where: { userId: auth.user.id, isActive: true },
      select: { id: true },
    });
    if (tutor && course.tutorId === tutor.id) {
      return { allowed: true, courseId: course.id, institutionId };
    }
    return { allowed: false, reason: 'forbidden' };
  }

  return { allowed: false, reason: 'forbidden' };
}

export async function checkModuleManageAccess(
  auth: Pick<AuthResult, 'role' | 'user'>,
  moduleId: string,
): Promise<CourseAccessResult> {
  const mod = await prisma.module.findUnique({
    where: { id: moduleId },
    select: { courseId: true },
  });
  if (!mod) {
    return { allowed: false, reason: 'not_found' };
  }
  return checkCourseManageAccess(auth, mod.courseId);
}

export async function checkLessonManageAccess(
  auth: Pick<AuthResult, 'role' | 'user'>,
  lessonId: string,
): Promise<CourseAccessResult> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { module: { select: { courseId: true } } },
  });
  if (!lesson) {
    return { allowed: false, reason: 'not_found' };
  }
  return checkCourseManageAccess(auth, lesson.module.courseId);
}
