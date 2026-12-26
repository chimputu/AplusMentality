// lib/assessment/window.ts
// Single source of truth for assessment open/close/due/time-limit window checks.
//
// Policy:
// - Starting an attempt is strictly blocked at `closeAt` / `dueDate` (0s grace).
// - Submitting an already-started attempt allows a 60-second grace window past
//   `closeAt`, `dueDate`, and `timeLimit` so in-flight requests and auto-submits
//   at the deadline do not fail due to network latency.

export const ASSESSMENT_START_GRACE_SECONDS = 0;
export const ASSESSMENT_SUBMIT_GRACE_SECONDS = 60;

export interface AssessmentWindow {
  openAt?: Date | null;
  closeAt?: Date | null;
  dueDate?: Date | null;
  timeLimit?: number | null;
}

export type WindowCheckResult =
  | { allowed: true }
  | { allowed: false; reason: string; expired?: boolean };

/**
 * Returns the earliest authoritative deadline for an attempt across:
 * - `attemptStartedAt + timeLimit` (when `timeLimit > 0` and `attemptStartedAt` is known)
 * - `closeAt`
 * - `dueDate`
 * Returns `null` when no deadline applies.
 */
export function computeEffectiveDeadline(
  assessment: AssessmentWindow,
  attemptStartedAt?: Date | null,
): Date | null {
  const candidates: number[] = [];

  if (assessment.closeAt) {
    candidates.push(new Date(assessment.closeAt).getTime());
  }
  if (assessment.dueDate) {
    candidates.push(new Date(assessment.dueDate).getTime());
  }
  if (assessment.timeLimit && assessment.timeLimit > 0 && attemptStartedAt) {
    candidates.push(new Date(attemptStartedAt).getTime() + assessment.timeLimit * 60_000);
  }

  if (candidates.length === 0) return null;
  return new Date(Math.min(...candidates));
}

/**
 * Computes remaining whole seconds from `now` until the effective deadline,
 * clamped to `>= 0`. Returns `null` when no deadline applies.
 */
export function computeRemainingSeconds(
  assessment: AssessmentWindow,
  now: Date,
  attemptStartedAt?: Date | null,
): number | null {
  const deadline = computeEffectiveDeadline(assessment, attemptStartedAt);
  if (!deadline) return null;
  return Math.max(0, Math.floor((deadline.getTime() - now.getTime()) / 1000));
}

export function checkAssessmentWindow(
  assessment: AssessmentWindow,
  now: Date,
  mode: 'start' | 'submit',
  attemptStartedAt?: Date | null,
): WindowCheckResult {
  const graceMs =
    (mode === 'submit' ? ASSESSMENT_SUBMIT_GRACE_SECONDS : ASSESSMENT_START_GRACE_SECONDS) * 1000;

  if (assessment.openAt && now.getTime() < assessment.openAt.getTime()) {
    return { allowed: false, reason: 'This assessment has not opened yet.', expired: false };
  }

  if (assessment.closeAt && now.getTime() > assessment.closeAt.getTime() + graceMs) {
    return { allowed: false, reason: 'This assessment has closed.', expired: true };
  }

  if (assessment.dueDate && now.getTime() > assessment.dueDate.getTime() + graceMs) {
    return { allowed: false, reason: 'The due date for this assessment has passed.', expired: true };
  }

  if (
    mode === 'submit' &&
    assessment.timeLimit &&
    assessment.timeLimit > 0 &&
    attemptStartedAt
  ) {
    const elapsedSeconds = Math.floor((now.getTime() - attemptStartedAt.getTime()) / 1000);
    const maxAllowedSeconds = assessment.timeLimit * 60 + ASSESSMENT_SUBMIT_GRACE_SECONDS;
    if (elapsedSeconds > maxAllowedSeconds) {
      return { allowed: false, reason: 'Time limit exceeded for this attempt.', expired: true };
    }
  }

  return { allowed: true };
}
