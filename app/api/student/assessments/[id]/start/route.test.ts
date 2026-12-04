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
});