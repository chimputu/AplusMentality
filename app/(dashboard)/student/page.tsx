export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Flame, Layers } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getDashboardData } from '@/lib/dashboard/get-dashboard-data';
import { computeStudyStreak } from '@/lib/study/weekly-progress';
import DashboardHome, { DashboardSkeleton } from '@/components/dashboard/DashboardHome';

async function StudentWeeklyProgress() {
  const auth = await requireAuth(['STUDENT']);
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    weeklyAssessments,
    recentAttemptDates,
    weeklyReviews,
    recentReviewDates,
    dueFlashcards,
  ] = await Promise.all([
    prisma.assessmentAttempt
      .count({
        where: {
          userId: auth.userId,
          submittedAt: { gte: weekAgo },
        },
      })
      .catch(() => 0),
    prisma.assessmentAttempt
      .findMany({
        where: {
          userId: auth.userId,
          submittedAt: { gte: monthAgo },
        },
        select: { submittedAt: true },
        take: 120,
      })
      .catch(() => []),
    prisma.flashcardReview
      .count({
        where: {
          userId: auth.userId,
          reviewedAt: { gte: weekAgo },
        },
      })
      .catch(() => 0),
    prisma.flashcardReview
      .findMany({
        where: {
          userId: auth.userId,
          reviewedAt: { gte: monthAgo },
        },
        select: { reviewedAt: true },
        take: 200,
      })
      .catch(() => []),
    prisma.flashcard
      .count({
        where: {
          userId: auth.userId,
          nextReviewAt: { lte: now },
        },
      })
      .catch(() => 0),
  ]);

  const activityDates: Date[] = [];
  for (const row of recentAttemptDates) {
    if (row.submittedAt) activityDates.push(row.submittedAt);
  }
  for (const row of recentReviewDates) {
    activityDates.push(row.reviewedAt);
  }

  const streakDays = computeStudyStreak(activityDates, now);

  return (
    <section
      aria-labelledby="weekly-progress-heading"
      className="mx-auto w-full max-w-wide px-3 pb-6 sm:px-4 lg:px-6"
    >
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="weekly-progress-heading"
              className="text-base font-semibold text-foreground"
            >
              This Week
            </h2>
            <p className="text-xs text-muted-foreground">
              Your recent study momentum over the last 7 days.
            </p>
          </div>
          <Link
            href="/student/flashcards"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            {dueFlashcards > 0 ? `Review ${dueFlashcards} due` : 'Open flashcards'}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <Flame className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xl font-bold leading-tight text-foreground tabular-nums">
                {streakDays} {streakDays === 1 ? 'day' : 'days'}
              </p>
              <p className="text-xs text-muted-foreground">Study streak</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xl font-bold leading-tight text-foreground tabular-nums">
                {weeklyAssessments}
              </p>
              <p className="text-xs text-muted-foreground">Assessments completed</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xl font-bold leading-tight text-foreground tabular-nums">
                {weeklyReviews}
              </p>
              <p className="text-xs text-muted-foreground">Flashcards reviewed</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

async function StudentDashboardContent() {
  const data = await getDashboardData();
  return <DashboardHome data={data} />;
}

export default function StudentPage() {
  return (
    <>
      <Suspense fallback={<DashboardSkeleton />}>
        <StudentDashboardContent />
      </Suspense>
      <Suspense fallback={null}>
        <StudentWeeklyProgress />
      </Suspense>
    </>
  );
}
