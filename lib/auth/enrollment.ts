import { prisma } from '@/lib/prisma';
import type { EnrollmentStatus } from '@/generated/prisma/enums';
import type { AssessmentWindow } from '@/lib/assessment/window';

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
