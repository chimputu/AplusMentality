// lib/analytics/funnel.ts
// Lightweight, PII-free product funnel event helper tracking the core student journey:
//   sign_up -> enrolled -> first_quiz_completed -> quiz_retake -> tutor_request
//
// Designed to be safe on both server and client: never throws, never logs emails,
// passwords, or full names.

export type FunnelStep =
  | 'sign_up'
  | 'enrolled'
  | 'first_quiz_completed'
  | 'quiz_retake'
  | 'tutor_request';

export interface FunnelEventPayload {
  step: FunnelStep;
  institutionSlug?: string;
  courseCode?: string;
  mode?: string;
  scorePercent?: number;
  passed?: boolean;
  timestamp?: string;
}

const VALID_STEPS: ReadonlySet<FunnelStep> = new Set([
  'sign_up',
  'enrolled',
  'first_quiz_completed',
  'quiz_retake',
  'tutor_request',
]);

export function sanitizeFunnelEvent(payload: FunnelEventPayload): Required<Pick<FunnelEventPayload, 'step' | 'timestamp'>> & Omit<FunnelEventPayload, 'step' | 'timestamp'> | null {
  if (!VALID_STEPS.has(payload.step)) return null;

  const clean: Required<Pick<FunnelEventPayload, 'step' | 'timestamp'>> &
    Omit<FunnelEventPayload, 'step' | 'timestamp'> = {
    step: payload.step,
    timestamp: payload.timestamp ?? new Date().toISOString(),
  };

  if (payload.institutionSlug) clean.institutionSlug = payload.institutionSlug.slice(0, 80);
  if (payload.courseCode) clean.courseCode = payload.courseCode.slice(0, 40);
  if (payload.mode) clean.mode = payload.mode.slice(0, 40);
  if (typeof payload.scorePercent === 'number' && Number.isFinite(payload.scorePercent)) {
    clean.scorePercent = Math.max(0, Math.min(100, Math.round(payload.scorePercent)));
  }
  if (typeof payload.passed === 'boolean') clean.passed = payload.passed;

  return clean;
}

export function trackFunnelStep(payload: FunnelEventPayload): void {
  try {
    const event = sanitizeFunnelEvent(payload);
    if (!event) return;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aplus:funnel', { detail: event }));
      return;
    }

    // Structured server log suitable for Vercel Log Drains / observability dashboards.
    console.info('[funnel]', JSON.stringify(event));
  } catch {
    // Observability must never break user flows.
  }
}
