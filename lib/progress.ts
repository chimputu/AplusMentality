import { prisma } from '@/lib/prisma';

/**
 * Real-time course progress, computed strictly from live records:
 *  - ResourceProgress rows (manual toggles / video watch %)
 *  - Existing submission records (quiz/test/assignment submissions,
 *    submitted assessment attempts)
 *  - LessonCompletion records (lesson video/slides/quiz treated complete)
 * Nothing here is hardcoded; a missing ResourceProgress table (pre-migration
 * database) degrades gracefully to the submission/lesson sources.
 */

export {
  RESOURCE_TYPES,
  PROGRESS_CATEGORIES,
  categoryOf,
  type ResourceType,
  type ProgressCategory,
  type CategoryProgress,
  type CourseProgressSummary,
} from './progress-shared';
import {
  PROGRESS_CATEGORIES,
  categoryOf,
  type ProgressCategory,
  type CategoryProgress,
  type CourseProgressSummary,
} from './progress-shared';

export interface StaffCourseProgress {
  label: 'Avg. Completion' | 'Course Readiness';
  percentage: number;
}

type CategoryTotals = Record<ProgressCategory, number>;

async function safe<T>(fallback: T, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

export function summarize(completedKeys: Set<string>, totals: CategoryTotals): CourseProgressSummary {
  const byCategory = {} as Record<ProgressCategory, CategoryProgress>;
  let totalItems = 0;
  let completedItems = 0;
  for (const cat of PROGRESS_CATEGORIES) {
    const prefix = `${cat}:`;
    let completed = 0;
    for (const k of completedKeys) if (k.startsWith(prefix)) completed += 1;
    completed = Math.min(completed, totals[cat]);
    byCategory[cat] = { completed, total: totals[cat] };
    totalItems += totals[cat];
    completedItems += completed;
  }
  return {
    percentage: totalItems === 0 ? 0 : Math.min(100, Math.round((completedItems / totalItems) * 100)),
    completedItems,
    totalItems,
    byCategory,
  };
}

/** Live per-category item totals for one course. */
export async function getCourseCategoryTotals(courseId: string): Promise<CategoryTotals> {
  const [videos, slides, quizzes, tests, assessments, assignments, pastPapers] = await Promise.all([
    safe(0, () => prisma.video.count({ where: { courseId } })),
    safe(0, () => prisma.lectureSlide.count({ where: { courseId } })),
    safe(0, () => prisma.quiz.count({ where: { courseId } })),
    safe(0, () => prisma.test.count({ where: { courseId } })),
    safe(0, () => prisma.assessment.count({ where: { courseId } })),
    safe(0, () => prisma.assignment.count({ where: { courseId } })),
    safe(0, () => prisma.pastPaper.count({ where: { courseId } })),
  ]);
  return {
    VIDEO: videos,
    SLIDE: slides,
    QUIZ: quizzes + tests + assessments,
    ASSIGNMENT: assignments,
    PAST_PAPER: pastPapers,
  };
}

const key = (type: string, id: string) => `${categoryOf(type)}:${id}`;

/** All completed-resource keys for a student in one course, from every live source. */
export async function getCompletedResourceKeys(userId: string, courseId: string): Promise<Set<string>> {
  const keys = new Set<string>();
  const [rp, quizSubs, testSubs, assignmentSubs, attempts, lessonCompletions] = await Promise.all([
    safe([] as { resourceId: string; resourceType: string }[], () =>
      prisma.resourceProgress.findMany({
        where: { userId, courseId, isCompleted: true },
        select: { resourceId: true, resourceType: true },
      }),
    ),
    safe([] as { quizId: string }[], () =>
      prisma.quizSubmission.findMany({ where: { userId, quiz: { courseId } }, select: { quizId: true } }),
    ),
    safe([] as { testId: string }[], () =>
      prisma.testSubmission.findMany({ where: { userId, test: { courseId } }, select: { testId: true } }),
    ),
    safe([] as { assignmentId: string }[], () =>
      prisma.assignmentSubmission.findMany({ where: { userId, assignment: { courseId } }, select: { assignmentId: true } }),
    ),
    safe([] as { assessmentId: string }[], () =>
      prisma.assessmentAttempt.findMany({
        where: { userId, submittedAt: { not: null }, assessment: { courseId } },
        select: { assessmentId: true },
      }),
    ),
    safe([] as { lesson: { videoId: string | null; slidesId: string | null; quizId: string | null } }[], () =>
      prisma.lessonCompletion.findMany({
        where: { userId, lesson: { module: { courseId } } },
        select: { lesson: { select: { videoId: true, slidesId: true, quizId: true } } },
      }),
    ),
  ]);

  for (const r of rp) keys.add(key(r.resourceType, r.resourceId));
  for (const s of quizSubs) keys.add(key('QUIZ', s.quizId));
  for (const s of testSubs) keys.add(key('TEST', s.testId));
  for (const s of assignmentSubs) keys.add(key('ASSIGNMENT', s.assignmentId));
  for (const a of attempts) keys.add(key('ASSESSMENT', a.assessmentId));
  for (const c of lessonCompletions) {
    if (c.lesson.videoId) keys.add(key('VIDEO', c.lesson.videoId));
    if (c.lesson.slidesId) keys.add(key('SLIDE', c.lesson.slidesId));
    if (c.lesson.quizId) keys.add(key('QUIZ', c.lesson.quizId));
  }
  return keys;
}

/** Personal progress summary for a student in a course. */
export async function getStudentCourseProgress(userId: string, courseId: string): Promise<CourseProgressSummary> {
  const [totals, keys] = await Promise.all([getCourseCategoryTotals(courseId), getCompletedResourceKeys(userId, courseId)]);
  return summarize(keys, totals);
}

export interface CourseCountsMeta {
  id: string;
  isPublished: boolean;
  enrolledCount: number;
  counts: { videos: number; slides: number; quizzes: number; tests: number; assignments: number; pastPapers: number; assessments: number };
}

/**
 * Staff view: average enrolled-student completion (from the live
 * Enrollment.progress values maintained by lesson completions), or — when
 * nobody is enrolled yet — Course Readiness: the share of the five syllabus
 * components (published, videos, slides, assessments, past papers) present.
 */
export async function getStaffCourseProgress(
  course: CourseCountsMeta,
  avgEnrollmentProgress: number | null,
): Promise<StaffCourseProgress> {
  if (course.enrolledCount > 0 && avgEnrollmentProgress !== null) {
    return { label: 'Avg. Completion', percentage: Math.round(avgEnrollmentProgress) };
  }
  const components = [
    course.isPublished,
    course.counts.videos > 0,
    course.counts.slides > 0,
    course.counts.quizzes + course.counts.tests + course.counts.assignments + course.counts.assessments > 0,
    course.counts.pastPapers > 0,
  ];
  const present = components.filter(Boolean).length;
  return { label: 'Course Readiness', percentage: Math.round((present / components.length) * 100) };
}

export interface DashboardCourseProgress {
  label: string;
  percentage: number;
  completedItems: number | null;
  totalItems: number | null;
}

/**
 * Bulk progress for a list of dashboard course cards (one pass, no N+1).
 * Students get personal completion; staff get avg completion / readiness.
 */
export async function getDashboardProgressForCourses(
  userId: string,
  role: string,
  courses: CourseCountsMeta[],
): Promise<Map<string, DashboardCourseProgress>> {
  const out = new Map<string, DashboardCourseProgress>();
  if (courses.length === 0) return out;
  const ids = courses.map((c) => c.id);
  const totalsOf = (c: CourseCountsMeta): CategoryTotals => ({
    VIDEO: c.counts.videos,
    SLIDE: c.counts.slides,
    QUIZ: c.counts.quizzes + c.counts.tests + c.counts.assessments,
    ASSIGNMENT: c.counts.assignments,
    PAST_PAPER: c.counts.pastPapers,
  });

  if (role === 'STUDENT') {
    const [rp, quizSubs, testSubs, assignmentSubs, attempts, lessonCompletions] = await Promise.all([
      safe([] as { courseId: string; resourceId: string; resourceType: string }[], () =>
        prisma.resourceProgress.findMany({
          where: { userId, courseId: { in: ids }, isCompleted: true },
          select: { courseId: true, resourceId: true, resourceType: true },
        }),
      ),
      safe([] as { quiz: { courseId: string | null }; quizId: string }[], () =>
        prisma.quizSubmission.findMany({ where: { userId, quiz: { courseId: { in: ids } } }, select: { quizId: true, quiz: { select: { courseId: true } } } }),
      ),
      safe([] as { test: { courseId: string | null }; testId: string }[], () =>
        prisma.testSubmission.findMany({ where: { userId, test: { courseId: { in: ids } } }, select: { testId: true, test: { select: { courseId: true } } } }),
      ),
      safe([] as { assignment: { courseId: string | null }; assignmentId: string }[], () =>
        prisma.assignmentSubmission.findMany({
          where: { userId, assignment: { courseId: { in: ids } } },
          select: { assignmentId: true, assignment: { select: { courseId: true } } },
        }),
      ),
      safe([] as { assessment: { courseId: string }; assessmentId: string }[], () =>
        prisma.assessmentAttempt.findMany({
          where: { userId, submittedAt: { not: null }, assessment: { courseId: { in: ids } } },
          select: { assessmentId: true, assessment: { select: { courseId: true } } },
        }),
      ),
      safe([] as { lesson: { videoId: string | null; slidesId: string | null; quizId: string | null; module: { courseId: string } } }[], () =>
        prisma.lessonCompletion.findMany({
          where: { userId, lesson: { module: { courseId: { in: ids } } } },
          select: { lesson: { select: { videoId: true, slidesId: true, quizId: true, module: { select: { courseId: true } } } } },
          take: 5000,
        }),
      ),
    ]);

    const keysByCourse = new Map<string, Set<string>>(ids.map((id) => [id, new Set<string>()]));
    const add = (courseId: string | null, k: string) => {
      if (courseId) keysByCourse.get(courseId)?.add(k);
    };
    for (const r of rp) add(r.courseId, key(r.resourceType, r.resourceId));
    for (const s of quizSubs) add(s.quiz.courseId, key('QUIZ', s.quizId));
    for (const s of testSubs) add(s.test.courseId, key('TEST', s.testId));
    for (const s of assignmentSubs) add(s.assignment.courseId, key('ASSIGNMENT', s.assignmentId));
    for (const a of attempts) add(a.assessment.courseId, key('ASSESSMENT', a.assessmentId));
    for (const c of lessonCompletions) {
      const cid = c.lesson.module.courseId;
      if (c.lesson.videoId) add(cid, key('VIDEO', c.lesson.videoId));
      if (c.lesson.slidesId) add(cid, key('SLIDE', c.lesson.slidesId));
      if (c.lesson.quizId) add(cid, key('QUIZ', c.lesson.quizId));
    }

    for (const c of courses) {
      const s = summarize(keysByCourse.get(c.id) ?? new Set<string>(), totalsOf(c));
      out.set(c.id, { label: 'Your Progress', percentage: s.percentage, completedItems: s.completedItems, totalItems: s.totalItems });
    }
    return out;
  }

  // Staff: average Enrollment.progress per course (single groupBy).
  const grouped = await safe([] as { courseId: string; _avg: { progress: number | null } }[], () =>
    prisma.enrollment.groupBy({
      by: ['courseId'],
      where: { courseId: { in: ids } },
      _avg: { progress: true },
    }),
  );
  const avgByCourse = new Map(grouped.map((g) => [g.courseId, g._avg.progress]));
  for (const c of courses) {
    const staff = await getStaffCourseProgress(c, avgByCourse.get(c.id) ?? null);
    out.set(c.id, { label: staff.label, percentage: staff.percentage, completedItems: null, totalItems: null });
  }
  return out;
}
