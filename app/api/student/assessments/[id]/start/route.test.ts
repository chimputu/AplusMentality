import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  userFindUnique: vi.fn(),
  assessmentFindUnique: vi.fn(),
  attemptCreate: vi.fn(),
  computeAttemptPolicy: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    assessment: { findUnique: mocks.assessmentFindUnique },
    assessmentAttempt: { create: mocks.attemptCreate },
  },
}));
vi.mock('@/lib/attempt-policy', () => ({ computeAttemptPolicy: mocks.computeAttemptPolicy }));

import { POST } from './route';

describe('POST /api/student/assessments/[id]/start', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({ userId: 'clerk-student-id' });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'database-student-id',
      clerkId: 'clerk-student-id',
      name: 'Alice Banda',
      firstName: 'Alice',
    });
    mocks.assessmentFindUnique.mockReset().mockResolvedValue({
      id: 'assessment-id',
      mode: 'NATIVE',
      isPublished: true,
      openAt: null,
      closeAt: null,
      attemptsMax: 3,
      attemptCooldownHrs: 0,
      attempts: [],
      overrides: [
        { userId: 'database-student-id', extraAttempts: 1, waiveCooldown: false },
        { userId: 'clerk-student-id', extraAttempts: 2, waiveCooldown: false },
      ],
      questions: [],
      shuffleQs: false,
    });
    mocks.attemptCreate.mockReset().mockResolvedValue({ id: 'new-attempt' });
    mocks.computeAttemptPolicy.mockReset().mockReturnValue({
      canStart: true,
      attemptsUsed: 0,
      attemptsMax: 3,
      attemptsLeft: 3,
      cooldownEndsAt: null,
      bestScore: null,
    });
  });

  it('uses the Clerk ID for attempts and prefers current over legacy overrides', async () => {
    const request = new NextRequest('http://localhost/api/student/assessments/assessment-id/start', {
      method: 'POST',
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'assessment-id' }),
    });

    expect(response.status).toBe(200);
    expect(mocks.assessmentFindUnique).toHaveBeenCalledWith(expect.objectContaining({
      include: expect.objectContaining({
        attempts: expect.objectContaining({ where: { userId: 'clerk-student-id' } }),
        overrides: expect.objectContaining({
          where: { userId: { in: ['clerk-student-id', 'database-student-id'] } },
        }),
      }),
    }));
    expect(mocks.computeAttemptPolicy).toHaveBeenCalledWith(expect.objectContaining({
      override: { userId: 'clerk-student-id', extraAttempts: 2, waiveCooldown: false },
    }));
    expect(mocks.attemptCreate).toHaveBeenCalledWith({
      data: {
        assessmentId: 'assessment-id',
        userId: 'clerk-student-id',
        attemptNumber: 1,
      },
    });
  });

  it('uses explicit question select and strips answer-key fields from the response (C3)', async () => {
    mocks.assessmentFindUnique.mockResolvedValueOnce({
      id: 'assessment-id',
      mode: 'NATIVE',
      isPublished: true,
      openAt: null,
      closeAt: null,
      attemptsMax: 3,
      attemptCooldownHrs: 0,
      attempts: [],
      overrides: [],
      shuffleQs: false,
      questions: [
        {
          id: 'q1',
          order: 1,
          type: 'MULTIPLE_CHOICE',
          prompt: '2 + 2 = ?',
          points: 1,
          options: [
            { id: 'a', text: '3', isCorrect: false },
            { id: 'b', text: '4', isCorrect: true },
          ],
          correctId: 'b',
          correctText: '4',
          acceptedAnswers: ['4'],
          correctNumber: 4,
          tolerance: 0,
          matchingPairs: [{ left: '2+2', right: '4' }],
          explanation: 'Basic arithmetic',
          questionOptions: [
            { id: 'opt-1', text: '4', order: 1, isCorrect: true },
          ],
        },
      ],
    });

    const request = new NextRequest('http://localhost/api/student/assessments/assessment-id/start', {
      method: 'POST',
    });
    const response = await POST(request, {
      params: Promise.resolve({ id: 'assessment-id' }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    // Verify Prisma query uses explicit select without answer-key columns
    const queryArg = mocks.assessmentFindUnique.mock.calls[0][0];
    expect(queryArg.include.questions.select).toBeDefined();
    expect(queryArg.include.questions.select.correctId).toBeUndefined();
    expect(queryArg.include.questions.select.correctText).toBeUndefined();
    expect(queryArg.include.questions.select.explanation).toBeUndefined();

    // Verify response JSON contains zero answer-key fields
    const q = body.assessment.questions[0];
    expect(q.correctId).toBeUndefined();
    expect(q.correctText).toBeUndefined();
    expect(q.acceptedAnswers).toBeUndefined();
    expect(q.correctNumber).toBeUndefined();
    expect(q.tolerance).toBeUndefined();
    expect(q.matchingPairs).toBeUndefined();
    expect(q.explanation).toBeUndefined();
    expect(q.options[1].isCorrect).toBeUndefined();
    expect(q.questionOptions[0].isCorrect).toBeUndefined();
    expect(body.assessment.overrides).toBeUndefined();
  });
});