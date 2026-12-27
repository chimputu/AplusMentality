import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  userFindUnique: vi.fn(),
  attemptFindFirst: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    assessmentAttempt: { findFirst: mocks.attemptFindFirst },
  },
}));

import { canRevealAnswers } from '../assessment/reveal-policy';
import { getAttemptResult } from '../actions/attempts';

describe('C3 answer-key reveal gating', () => {
  const sampleQuestion = {
    id: 'q1',
    order: 1,
    type: 'MULTIPLE_CHOICE',
    prompt: 'Capital of Zambia?',
    points: 2,
    options: [{ id: 'a', text: 'Lusaka', isCorrect: true }],
    correctId: 'a',
    correctText: 'Lusaka',
    acceptedAnswers: ['Lusaka'],
    correctNumber: null,
    tolerance: null,
    matchingPairs: null,
    explanation: 'Lusaka is the capital city.',
    questionOptions: [{ id: 'opt1', text: 'Lusaka', order: 1, isCorrect: true }],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ userId: 'clerk-student-1' });
    mocks.userFindUnique.mockResolvedValue({ id: 'u1', clerkId: 'clerk-student-1' });
  });

  it('evaluates ResultReveal policies accurately and always requires a submitted attempt', () => {
    const now = new Date('2026-12-11T10:00:00Z');
    const submitted = { submittedAt: new Date('2026-12-11T09:30:00Z') };
    const unsubmitted = { submittedAt: null };

    // Unsubmitted attempt MUST NEVER reveal answers even when showAnswersAfter is IMMEDIATELY
    expect(canRevealAnswers({ showAnswersAfter: 'IMMEDIATELY' }, unsubmitted, now)).toBe(false);
    expect(canRevealAnswers({ showAnswersAfter: 'IMMEDIATELY' }, null, now)).toBe(false);

    expect(canRevealAnswers({ showAnswersAfter: 'IMMEDIATELY' }, submitted, now)).toBe(true);
    expect(canRevealAnswers({ showAnswersAfter: 'NEVER' }, submitted, now)).toBe(false);
    expect(
      canRevealAnswers({ showAnswersAfter: 'AFTER_CLOSE', closeAt: new Date('2026-12-12T00:00:00Z') }, submitted, now)
    ).toBe(false);
    expect(
      canRevealAnswers({ showAnswersAfter: 'AFTER_CLOSE', closeAt: new Date('2026-12-10T00:00:00Z') }, submitted, now)
    ).toBe(true);
    expect(
      canRevealAnswers({ showAnswersAfter: 'AFTER_MANUAL', resultsReleasedAt: null }, submitted, now)
    ).toBe(false);
    expect(
      canRevealAnswers({ showAnswersAfter: 'AFTER_MANUAL', resultsReleasedAt: new Date('2026-12-10T00:00:00Z') }, submitted, now)
    ).toBe(true);
  });

  it('strips answer-key fields from getAttemptResult when showAnswersAfter is NEVER', async () => {
    mocks.attemptFindFirst.mockResolvedValue({
      id: 'att-1',
      score: 2,
      totalPoints: 2,
      percentage: 100,
      passed: true,
      timeSpent: 60,
      submittedAt: new Date(),
      answers: { q1: { selectedOptionId: 'a' } },
      assessment: {
        id: 'ass-1',
        title: 'Quiz 1',
        showAnswersAfter: 'NEVER',
        closeAt: null,
        resultsReleasedAt: null,
        questions: [sampleQuestion],
      },
    });

    const result = await getAttemptResult('att-1');
    expect(result.showAnswers).toBe(false);
    const q = result.assessment.questions[0] as Record<string, unknown>;
    expect(q.correctId).toBeUndefined();
    expect(q.correctText).toBeUndefined();
    expect(q.acceptedAnswers).toBeUndefined();
    expect(q.explanation).toBeUndefined();
    expect((q.options as Array<Record<string, unknown>>)[0].isCorrect).toBeUndefined();
    expect((q.questionOptions as Array<Record<string, unknown>>)[0].isCorrect).toBeUndefined();
  });

  it('preserves answer-key fields when showAnswersAfter is IMMEDIATELY', async () => {
    mocks.attemptFindFirst.mockResolvedValue({
      id: 'att-1',
      score: 2,
      totalPoints: 2,
      percentage: 100,
      passed: true,
      timeSpent: 60,
      submittedAt: new Date(),
      answers: { q1: { selectedOptionId: 'a' } },
      assessment: {
        id: 'ass-1',
        title: 'Quiz 1',
        showAnswersAfter: 'IMMEDIATELY',
        closeAt: null,
        resultsReleasedAt: null,
        questions: [sampleQuestion],
      },
    });

    const result = await getAttemptResult('att-1');
    expect(result.showAnswers).toBe(true);
    const q = result.assessment.questions[0] as Record<string, unknown>;
    expect(q.correctText).toBe('Lusaka');
    expect(q.explanation).toBe('Lusaka is the capital city.');
  });

  it('exposes matchingLeft and shuffled matchingRight without leaking matchingPairs', async () => {
    const { stripQuestionAnswerKey } = await import('@/lib/assessment/reveal-policy');
    const safe = stripQuestionAnswerKey({
      id: 'q-match',
      type: 'MATCHING',
      prompt: 'Match protocols',
      points: 4,
      matchingPairs: [
        { left: 'HTTP', right: '80' },
        { left: 'HTTPS', right: '443' },
        { left: 'SSH', right: '22' },
      ],
      explanation: 'Standard ports',
    });

    expect((safe as Record<string, unknown>).matchingPairs).toBeUndefined();
    expect((safe as Record<string, unknown>).explanation).toBeUndefined();
    expect(safe.matchingLeft).toEqual(['HTTP', 'HTTPS', 'SSH']);
    expect([...(safe.matchingRight ?? [])].sort()).toEqual(['22', '443', '80']);
  });
});
