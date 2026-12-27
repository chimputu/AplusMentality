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

/**
 * Selects the single attempt that counts per student:
 * - Prefers graded attempts (`passed !== null && score !== null`)
 * - Among graded attempts, highest percentage wins (tie-break: highest score, then latest submittedAt)
 * - If a student only has submitted attempts awaiting manual review, returns the latest pending attempt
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
>(attempts: T[], defaultTotal: number, passMarkOverride: boolean, passingScore: number): CountingAttemptRow[] {
  const byUser = new Map<string, T[]>();
  for (const att of attempts) {
    const list = byUser.get(att.userId) ?? [];
    list.push(att);
    byUser.set(att.userId, list);
  }

  const rows: CountingAttemptRow[] = [];
  for (const [userId, userAttempts] of byUser.entries()) {
    const graded = userAttempts.filter((a) => a.passed !== null && a.score !== null);
    let chosen: T;
    if (graded.length > 0) {
      chosen = graded.sort((a, b) => {
        const aTotal = a.totalPoints && a.totalPoints > 0 ? a.totalPoints : defaultTotal;
        const bTotal = b.totalPoints && b.totalPoints > 0 ? b.totalPoints : defaultTotal;
        const aPct = aTotal > 0 ? toPercent(a.score ?? 0, aTotal) : Math.floor((a.percentage ?? 0) + 0.5);
        const bPct = bTotal > 0 ? toPercent(b.score ?? 0, bTotal) : Math.floor((b.percentage ?? 0) + 0.5);
        if (bPct !== aPct) return bPct - aPct;
        if ((b.score ?? 0) !== (a.score ?? 0)) return (b.score ?? 0) - (a.score ?? 0);
        return (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0);
      })[0];
    } else {
      chosen = userAttempts.sort(
        (a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0),
      )[0];
    }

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
