import { describe, expect, it } from 'vitest';
import {
  ASSESSMENT_START_GRACE_SECONDS,
  ASSESSMENT_SUBMIT_GRACE_SECONDS,
  checkAssessmentWindow,
  computeEffectiveDeadline,
  computeRemainingSeconds,
} from './window';

describe('assessment window policy', () => {
  const closeAt = new Date('2026-12-26T12:00:00Z');
  const dueDate = new Date('2026-12-26T12:00:00Z');
  const openAt = new Date('2026-12-26T10:00:00Z');

  it('documents 0s grace on start and 60s grace on submit', () => {
    expect(ASSESSMENT_START_GRACE_SECONDS).toBe(0);
    expect(ASSESSMENT_SUBMIT_GRACE_SECONDS).toBe(60);
  });

  it('blocks both start and submit before openAt (expired: false)', () => {
    const before = new Date('2026-12-26T09:59:59Z');
    const startRes = checkAssessmentWindow({ openAt, closeAt }, before, 'start');
    const submitRes = checkAssessmentWindow({ openAt, closeAt }, before, 'submit');
    expect(startRes.allowed).toBe(false);
    expect(submitRes.allowed).toBe(false);
    if (!submitRes.allowed) expect(submitRes.expired).toBe(false);
  });

  it('strictly blocks start at closeAt + 1s', () => {
    const afterClose = new Date(closeAt.getTime() + 1000);
    expect(checkAssessmentWindow({ openAt, closeAt }, closeAt, 'start').allowed).toBe(true);
    const res = checkAssessmentWindow({ openAt, closeAt }, afterClose, 'start');
    expect(res.allowed).toBe(false);
    if (!res.allowed) expect(res.expired).toBe(true);
  });

  it('allows submit within 60s after closeAt/dueDate and marks expired at 61s', () => {
    const at60s = new Date(closeAt.getTime() + 60_000);
    const at61s = new Date(closeAt.getTime() + 61_000);
    expect(checkAssessmentWindow({ openAt, closeAt, dueDate }, at60s, 'submit').allowed).toBe(true);
    const res = checkAssessmentWindow({ openAt, closeAt, dueDate }, at61s, 'submit');
    expect(res.allowed).toBe(false);
    if (!res.allowed) expect(res.expired).toBe(true);
  });

  it('allows submit within 60s after timeLimit expires and marks expired at 61s', () => {
    const startedAt = new Date('2026-12-26T11:00:00Z');
    const at60sGrace = new Date(startedAt.getTime() + 30 * 60_000 + 60_000);
    const at61sGrace = new Date(startedAt.getTime() + 30 * 60_000 + 61_000);
    expect(checkAssessmentWindow({ timeLimit: 30 }, at60sGrace, 'submit', startedAt).allowed).toBe(true);
    const res = checkAssessmentWindow({ timeLimit: 30 }, at61sGrace, 'submit', startedAt);
    expect(res.allowed).toBe(false);
    if (!res.allowed) expect(res.expired).toBe(true);
  });

  it('computes effective deadline as earliest of timeLimit, closeAt, and dueDate', () => {
    const startedAt = new Date('2026-12-26T11:45:00Z');
    // timeLimit would be 12:15, closeAt is 12:00, dueDate is 11:55 -> earliest is 11:55
    const earlierDue = new Date('2026-12-26T11:55:00Z');
    expect(
      computeEffectiveDeadline({ timeLimit: 30, closeAt, dueDate: earlierDue }, startedAt)?.toISOString(),
    ).toBe('2026-12-26T11:55:00.000Z');

    // startedAt 10:00 + 30m = 10:30 < closeAt 12:00 -> earliest is 10:30
    const earlyStart = new Date('2026-12-26T10:00:00Z');
    expect(
      computeEffectiveDeadline({ timeLimit: 30, closeAt, dueDate }, earlyStart)?.toISOString(),
    ).toBe('2026-12-26T10:30:00.000Z');
  });

  it('returns remaining seconds from server startedAt on reload/resume and clamps to 0', () => {
    const startedAt = new Date('2026-12-26T11:00:00Z');
    const after10Min = new Date('2026-12-26T11:10:00Z');
    const after45Min = new Date('2026-12-26T11:45:00Z');

    expect(computeRemainingSeconds({ timeLimit: 30 }, after10Min, startedAt)).toBe(20 * 60);
    expect(computeRemainingSeconds({ timeLimit: 30 }, after45Min, startedAt)).toBe(0);
    expect(computeRemainingSeconds({}, after10Min, startedAt)).toBeNull();
  });
});
