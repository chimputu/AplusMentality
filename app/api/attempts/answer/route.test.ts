import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  userFindUnique: vi.fn(),
  attemptFindUnique: vi.fn(),
  questionFindUnique: vi.fn(),
  assessmentItemCount: vi.fn(),
  answerUpsert: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    assessmentAttempt: { findUnique: mocks.attemptFindUnique },
    question: { findUnique: mocks.questionFindUnique },
    assessmentItem: { count: mocks.assessmentItemCount },
    answer: { upsert: mocks.answerUpsert },
  },
}));

import { POST } from './route';

describe('POST /api/attempts/answer', () => {
  beforeEach(() => {
    mocks.auth.mockReset().mockResolvedValue({ userId: 'clerk-student-id' });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'database-student-id',
      clerkId: 'clerk-student-id',
    });
    mocks.attemptFindUnique.mockReset().mockResolvedValue({
      userId: 'clerk-student-id',
      assessmentId: 'assessment-id',
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.questionFindUnique.mockReset().mockResolvedValue({ assessmentId: 'assessment-id' });
    mocks.assessmentItemCount.mockReset().mockResolvedValue(0);
    mocks.answerUpsert.mockReset().mockResolvedValue({ id: 'answer-id' });
  });

  it('recognizes the Clerk ID as the attempt owner', async () => {
    const request = new NextRequest('http://localhost/api/attempts/answer', {
      method: 'POST',
      body: JSON.stringify({
        attemptId: 'attempt-id',
        questionId: 'question-id',
        selectedOptionId: 'option-id',
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(mocks.answerUpsert).toHaveBeenCalledOnce();
  });
});