// lib/grading/mu-scale.ts
// Single source of truth for the official Mulungushi University (MU) grading scale.

export const MU_PASS_MARK = 50;
export const MU_GRADER_VERSION = '2.0.0-mu';

export interface MuGradeBand {
  readonly minPercent: number;
  readonly grade: 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D+' | 'D';
  readonly points: number;
  readonly description: string;
  readonly passed: boolean;
}

/**
 * Official Mulungushi University grading bands, sorted from highest to lowest minPercent.
 * Pass mark is 50% (C and above).
 */
export const MU_GRADE_BANDS: readonly MuGradeBand[] = [
  { minPercent: 86, grade: 'A+', points: 2.5, description: 'Upper Distinction', passed: true },
  { minPercent: 76, grade: 'A', points: 2.0, description: 'Distinction', passed: true },
  { minPercent: 66, grade: 'B+', points: 1.5, description: 'Merit', passed: true },
  { minPercent: 60, grade: 'B', points: 1.0, description: 'Credit', passed: true },
  { minPercent: 55, grade: 'C+', points: 0.5, description: 'Clear Pass', passed: true },
  { minPercent: 50, grade: 'C', points: 0.25, description: 'Bare Pass', passed: true },
  { minPercent: 45, grade: 'D+', points: 0, description: 'Bare Fail', passed: false },
  { minPercent: 0, grade: 'D', points: 0, description: 'Fail', passed: false },
] as const;

/**
 * Convert a raw score and total possible points into a whole-number percentage
 * using round half up (toward +infinity for non-negative scores).
 * Returns 0 when total <= 0 or score is not finite.
 */
export function toPercent(score: number, total: number): number {
  if (!Number.isFinite(score) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const raw = (score / total) * 100;
  return raw >= 0 ? Math.floor(raw + 0.5) : Math.ceil(raw - 0.5);
}

/**
 * Map a percentage to its official MU grade band.
 * Whole-number rounding (round half up) is applied before lookup.
 */
export function gradeForPercent(percent: number): MuGradeBand {
  const rounded = Number.isFinite(percent)
    ? percent >= 0
      ? Math.floor(percent + 0.5)
      : Math.ceil(percent - 0.5)
    : 0;

  for (const band of MU_GRADE_BANDS) {
    if (rounded >= band.minPercent) {
      return band;
    }
  }
  return MU_GRADE_BANDS[MU_GRADE_BANDS.length - 1];
}

/**
 * Returns true if the given percentage meets or exceeds the official MU pass mark (50%).
 * Applies round half up before comparison.
 */
export function isPass(percent: number): boolean {
  const rounded = Number.isFinite(percent)
    ? percent >= 0
      ? Math.floor(percent + 0.5)
      : Math.ceil(percent - 0.5)
    : 0;
  return rounded >= MU_PASS_MARK;
}

/**
 * Compute gap to pass mark (0 when already passing).
 */
export function gapToPass(percent: number): number {
  const rounded = Number.isFinite(percent) ? Math.floor(percent + 0.5) : 0;
  return Math.max(0, MU_PASS_MARK - rounded);
}
