import { gradeForPercent, isPass, toPercent } from './mu-scale';

export interface CountingAttemptRow {
  userId: string;
  studentName: string;
  studentEmail: string;
  attemptNumber: number;
  score: number | null;
  totalPoints: number | null;
  percentage: number | null;
  gradeLetter: string | null;
  gradePoints: number | null;
  passed: boolean | null;
  statusLabel: 'Passed' | 'Failed' | 'Pending review';
}

export interface AttemptSortable {
  score: number | null;
  totalPoints?: number | null;
  percentage: number | null;
  passed: boolean | null;
  submittedAt: Date | string | null;
}

function getSubmittedTime(value: Date | string | null | undefined): number {
  if (!value) return 0;
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Picks the single attempt that counts for a student given `keepBestScore`:
 * - Prefers graded attempts (`passed !== null && score !== null`)
 * - If `keepBestScore` is true: highest percentage wins (tie-break: highest score, then latest submittedAt)
 * - If `keepBestScore` is false: latest graded attempt (`submittedAt` desc) wins
 * - If no graded attempt exists yet, returns the most recently submitted attempt
 */
export function pickCountingAttemptForStudent<T extends AttemptSortable>(
  attempts: T[],
  keepBestScore: boolean,
  defaultTotal = 0,
): T | null {
  if (attempts.length === 0) return null;

  const graded = attempts.filter((a) => a.passed !== null && a.score !== null);
  if (graded.length === 0) {
    return [...attempts].sort((a, b) => getSubmittedTime(b.submittedAt) - getSubmittedTime(a.submittedAt))[0];
  }

  if (!keepBestScore) {
    return [...graded].sort((a, b) => getSubmittedTime(b.submittedAt) - getSubmittedTime(a.submittedAt))[0];
  }

  return [...graded].sort((a, b) => {
    const aTotal = a.totalPoints && a.totalPoints > 0 ? a.totalPoints : defaultTotal;
    const bTotal = b.totalPoints && b.totalPoints > 0 ? b.totalPoints : defaultTotal;
    const aPct = aTotal > 0 ? toPercent(a.score ?? 0, aTotal) : Math.floor((a.percentage ?? 0) + 0.5);
    const bPct = bTotal > 0 ? toPercent(b.score ?? 0, bTotal) : Math.floor((b.percentage ?? 0) + 0.5);
    if (bPct !== aPct) return bPct - aPct;
    if ((b.score ?? 0) !== (a.score ?? 0)) return (b.score ?? 0) - (a.score ?? 0);
    return getSubmittedTime(b.submittedAt) - getSubmittedTime(a.submittedAt);
  })[0];
}

/**
 * Selects the single attempt that counts per student for gradebook export,
 * following the assessment's `keepBestScore` setting.
 */
export function selectCountingAttempts<
  T extends {
    userId: string;
    attemptNumber: number;
    score: number | null;
    totalPoints: number | null;
    percentage: number | null;
    gradeLetter: string | null;
    gradePoints: number | null;
    passed: boolean | null;
    submittedAt: Date | null;
    user: { name: string | null; firstName?: string | null; email: string };
  },
>(
  attempts: T[],
  defaultTotal: number,
  passMarkOverride: boolean,
  passingScore: number,
  keepBestScore = true,
): CountingAttemptRow[] {
  const byUser = new Map<string, T[]>();
  for (const att of attempts) {
    const list = byUser.get(att.userId) ?? [];
    list.push(att);
    byUser.set(att.userId, list);
  }

  const rows: CountingAttemptRow[] = [];
  for (const [userId, userAttempts] of byUser.entries()) {
    const chosen = pickCountingAttemptForStudent(userAttempts, keepBestScore, defaultTotal)!;

    const total = chosen.totalPoints && chosen.totalPoints > 0 ? chosen.totalPoints : defaultTotal;
    const isGraded = chosen.passed !== null && chosen.score !== null && total > 0;
    const pct = isGraded ? toPercent(chosen.score!, total) : null;
    const band = pct !== null ? gradeForPercent(pct) : null;
    const passed =
      pct !== null
        ? passMarkOverride
          ? pct >= passingScore
          : isPass(pct)
        : null;

    rows.push({
      userId,
      studentName: chosen.user.name || chosen.user.firstName || chosen.user.email,
      studentEmail: chosen.user.email,
      attemptNumber: chosen.attemptNumber,
      score: isGraded ? chosen.score : null,
      totalPoints: total > 0 ? total : null,
      percentage: pct,
      gradeLetter: isGraded ? (chosen.gradeLetter ?? band?.grade ?? null) : null,
      gradePoints: isGraded ? (chosen.gradePoints ?? band?.points ?? null) : null,
      passed,
      statusLabel: passed === null ? 'Pending review' : passed ? 'Passed' : 'Failed',
    });
  }

  return rows.sort((a, b) => a.studentName.localeCompare(b.studentName));
}
