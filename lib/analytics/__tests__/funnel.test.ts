import { describe, expect, it, vi } from 'vitest';
import { sanitizeFunnelEvent, trackFunnelStep } from '@/lib/analytics/funnel';

describe('product funnel tracking', () => {
  it('sanitizes valid funnel steps and clamps scorePercent', () => {
    const clean = sanitizeFunnelEvent({
      step: 'first_quiz_completed',
      institutionSlug: 'mulungushi',
      courseCode: 'PHY101',
      scorePercent: 142,
      passed: true,
      timestamp: '2026-12-29T12:00:00.000Z',
    });

    expect(clean).toEqual({
      step: 'first_quiz_completed',
      institutionSlug: 'mulungushi',
      courseCode: 'PHY101',
      scorePercent: 100,
      passed: true,
      timestamp: '2026-12-29T12:00:00.000Z',
    });
  });

  it('dispatches a custom window event on the client without throwing', () => {
    const listener = vi.fn();
    window.addEventListener('aplus:funnel', listener);
    trackFunnelStep({ step: 'tutor_request', courseCode: 'PHY101', mode: 'online' });
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener('aplus:funnel', listener);
  });
});
