import { prisma } from '@/lib/prisma';
import type { EnrollmentStatus } from '@/generated/prisma/enums';
import type { AssessmentWindow } from '@/lib/assessment/window';

export type AutoEnrollDbClient = Pick<typeof prisma, 'course' | 'enrollment'>;

export const ACCESSIBLE_ENROLLMENT_STATUSES: readonly EnrollmentStatus[] = ['ACTIVE', 'CARRIED'];

export interface RetakeWindowLike {
  id: string;
  title: string;
  openAt: Date;
  closeAt: Date;
  extraAttempts: number;
  studentIds: string[];
  appliesToCarried: boolean;
}

export interface RetakeMatchContext {
  clerkUserId: string;
  enrollmentStatus: EnrollmentStatus | null;
  now: Date;
}

/**
 * Finds the best currently-active retake window matching this student.
 * A window matches when:
 * - `now` is between `openAt` and `closeAt` (inclusive)
 * - AND either `clerkUserId` is in `studentIds`, OR (`appliesToCarried` is true AND student's enrollment is `CARRIED`).
 * If multiple match, the one with the latest `closeAt` wins.
 */
export function findActiveRetakeWindow(
  retakeWindows: RetakeWindowLike[] | null | undefined,
  ctx: RetakeMatchContext,
): RetakeWindowLike | null {
  if (!retakeWindows || retakeWindows.length === 0) return null;

  const nowMs = ctx.now.getTime();
  const matches = retakeWindows.filter((w) => {
    const inTime = nowMs >= w.openAt.getTime() && nowMs <= w.closeAt.getTime();
    if (!inTime) return false;
    const explicitStudent = w.studentIds.includes(ctx.clerkUserId);
    const carriedMatch = w.appliesToCarried && ctx.enrollmentStatus === 'CARRIED';
    return explicitStudent || carriedMatch;
  });

  if (matches.length === 0) return null;
  return matches.sort((a, b) => b.closeAt.getTime() - a.closeAt.getTime())[0] ?? null;
}

/**
 * Resolves the effective open/close/due/timeLimit window for a student,
 * overriding `openAt`/`closeAt`/`dueDate` when a matching group RetakeWindow is active.
 */
export function resolveEffectiveAssessmentWindow(
  assessment: AssessmentWindow,
  retakeWindows: RetakeWindowLike[] | null | undefined,
  ctx: RetakeMatchContext,
): {
  window: AssessmentWindow;
  activeRetakeWindow: RetakeWindowLike | null;
  extraAttempts: number;
} {
  const activeRetakeWindow = findActiveRetakeWindow(retakeWindows, ctx);
  if (!activeRetakeWindow) {
    return { window: assessment, activeRetakeWindow: null, extraAttempts: 0 };
  }

  return {
    window: {
      openAt: activeRetakeWindow.openAt,
      closeAt: activeRetakeWindow.closeAt,
      dueDate: null,
      timeLimit: assessment.timeLimit,
    },
    activeRetakeWindow,
    extraAttempts: Math.max(0, activeRetakeWindow.extraAttempts),
  };
}

/**
 * Looks up a student's active/carried enrollment for a course.
 * Returns null if the student is not actively enrolled (or is COMPLETED/DROPPED).
 */
export async function getStudentCourseEnrollment(clerkUserId: string, courseId: string) {
  return prisma.enrollment.findFirst({
    where: {
      userId: clerkUserId,
      courseId,
      status: { in: ['ACTIVE', 'CARRIED'] },
    },
    select: {
      id: true,
      courseId: true,
      userId: true,
      status: true,
      source: true,
      enrolledAt: true,
    },
  });
}

/**
 * Automatically enrols a student into published courses matching their current
 * institution, programme, year, and period. Safe/idempotent (`skipDuplicates: true`).
 * Pass `tx` to run inside an existing `prisma.$transaction` for atomic updates.
 */
export async function autoEnrollStudentInCurrentCourses(
  student: {
    clerkId: string;
    institutionId: string | null;
    programmeId: string | null;
    year: number | null;
    period: string | null;
  },
  tx?: AutoEnrollDbClient,
): Promise<number> {
  if (!student.institutionId || !student.programmeId) return 0;

  const db = tx ?? prisma;

  const courses = await db.course.findMany({
    where: {
      isPublished: true,
      programmeId: student.programmeId,
      programme: { institutionId: student.institutionId },
      ...(student.year !== null && student.year !== undefined ? { year: student.year } : {}),
      ...(student.period !== null && student.period !== undefined ? { period: student.period } : {}),
    },
    select: { id: true },
  });

  if (courses.length === 0) return 0;

  const res = await db.enrollment.createMany({
    data: courses.map((course) => ({
      courseId: course.id,
      userId: student.clerkId,
      status: 'ACTIVE' as const,
      source: 'AUTO_ENROL',
    })),
    skipDuplicates: true,
  });

  return res.count;
}

/**
 * Automatically enrols all matching students in a newly published (or updated)
 * course inside the same institution and programme. Safe/idempotent (`skipDuplicates: true`).
 */
export async function autoEnrollStudentsInCourse(course: {
  id: string;
  isPublished: boolean;
  programmeId: string | null;
  year: number | null;
  period: string | null;
}): Promise<number> {
  if (!course.isPublished || !course.programmeId) return 0;

  const programme = await prisma.programme.findUnique({
    where: { id: course.programmeId },
    select: { institutionId: true },
  });
  if (!programme?.institutionId) return 0;

  const students = await prisma.user.findMany({
    where: {
      role: 'STUDENT',
      institutionId: programme.institutionId,
      programmeId: course.programmeId,
      ...(course.year !== null && course.year !== undefined ? { year: course.year } : {}),
      ...(course.period !== null && course.period !== undefined ? { period: course.period } : {}),
    },
    select: { clerkId: true },
  });

  if (students.length === 0) return 0;

  const res = await prisma.enrollment.createMany({
    data: students.map((student) => ({
      courseId: course.id,
      userId: student.clerkId,
      status: 'ACTIVE' as const,
      source: 'AUTO_ENROL',
    })),
    skipDuplicates: true,
  });

  return res.count;
}

