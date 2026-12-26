import { describe, expect, it } from 'vitest';
import {
  ASSESSMENT_START_GRACE_SECONDS,
  ASSESSMENT_SUBMIT_GRACE_SECONDS,
  checkAssessmentWindow,
} from './window';

describe('assessment window policy', () => {
  const closeAt = new Date('2026-12-26T12:00:00Z');
  const dueDate = new Date('2026-12-26T12:00:00Z');
  const openAt = new Date('2026-12-26T10:00:00Z');

  it('documents 0s grace on start and 60s grace on submit', () => {
    expect(ASSESSMENT_START_GRACE_SECONDS).toBe(0);
    expect(ASSESSMENT_SUBMIT_GRACE_SECONDS).toBe(60);
  });

  it('blocks both start and submit before openAt', () => {
    const before = new Date('2026-12-26T09:59:59Z');
    expect(checkAssessmentWindow({ openAt, closeAt }, before, 'start').allowed).toBe(false);
    expect(checkAssessmentWindow({ openAt, closeAt }, before, 'submit').allowed).toBe(false);
  });

  it('strictly blocks start at closeAt + 1s', () => {
    const afterClose = new Date(closeAt.getTime() + 1000);
    expect(checkAssessmentWindow({ openAt, closeAt }, closeAt, 'start').allowed).toBe(true);
    expect(checkAssessmentWindow({ openAt, closeAt }, afterClose, 'start').allowed).toBe(false);
  });

  it('allows submit within 60s after closeAt/dueDate and blocks at 61s', () => {
    const at60s = new Date(closeAt.getTime() + 60_000);
    const at61s = new Date(closeAt.getTime() + 61_000);
    expect(checkAssessmentWindow({ openAt, closeAt, dueDate }, at60s, 'submit').allowed).toBe(true);
    expect(checkAssessmentWindow({ openAt, closeAt, dueDate }, at61s, 'submit').allowed).toBe(false);
  });

  it('allows submit within 60s after timeLimit expires and blocks at 61s', () => {
    const startedAt = new Date('2026-12-26T11:00:00Z');
    const at60sGrace = new Date(startedAt.getTime() + 30 * 60_000 + 60_000);
    const at61sGrace = new Date(startedAt.getTime() + 30 * 60_000 + 61_000);
    expect(checkAssessmentWindow({ timeLimit: 30 }, at60sGrace, 'submit', startedAt).allowed).toBe(true);
    expect(checkAssessmentWindow({ timeLimit: 30 }, at61sGrace, 'submit', startedAt).allowed).toBe(false);
  });
});
