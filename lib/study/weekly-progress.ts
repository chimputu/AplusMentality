// lib/study/weekly-progress.ts
// Computes consecutive-day study streaks from assessment submission and flashcard review timestamps.

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Counts consecutive days with at least one study activity ending today (or
 * yesterday, so a student does not lose their streak before finishing today's
 * revision session).
 */
export function computeStudyStreak(
  activityDates: ReadonlyArray<Date>,
  now: Date = new Date(),
): number {
  if (activityDates.length === 0) return 0;

  const activeDays = new Set(activityDates.map(toDayKey));
  const todayKey = toDayKey(now);
  const yesterdayKey = toDayKey(new Date(now.getTime() - MS_PER_DAY));

  let cursorMs: number;
  if (activeDays.has(todayKey)) {
    cursorMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  } else if (activeDays.has(yesterdayKey)) {
    const y = new Date(now.getTime() - MS_PER_DAY);
    cursorMs = Date.UTC(y.getUTCFullYear(), y.getUTCMonth(), y.getUTCDate());
  } else {
    return 0;
  }

  let streak = 0;
  while (activeDays.has(toDayKey(new Date(cursorMs)))) {
    streak += 1;
    cursorMs -= MS_PER_DAY;
  }
  return streak;
}
