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
  | { allowed: false; reason: string };

export function checkAssessmentWindow(
  assessment: AssessmentWindow,
  now: Date,
  mode: 'start' | 'submit',
  attemptStartedAt?: Date | null,
): WindowCheckResult {
  const graceMs =
    (mode === 'submit' ? ASSESSMENT_SUBMIT_GRACE_SECONDS : ASSESSMENT_START_GRACE_SECONDS) * 1000;

  if (assessment.openAt && now.getTime() < assessment.openAt.getTime()) {
    return { allowed: false, reason: 'This assessment has not opened yet.' };
  }

  if (assessment.closeAt && now.getTime() > assessment.closeAt.getTime() + graceMs) {
    return { allowed: false, reason: 'This assessment has closed.' };
  }

  if (assessment.dueDate && now.getTime() > assessment.dueDate.getTime() + graceMs) {
    return { allowed: false, reason: 'The due date for this assessment has passed.' };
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
      return { allowed: false, reason: 'Time limit exceeded for this attempt.' };
    }
  }

  return { allowed: true };
}
