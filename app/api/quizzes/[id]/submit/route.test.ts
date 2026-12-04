import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  userFindUnique: vi.fn(),
  quizFindUnique: vi.fn(),
  enrollmentFindFirst: vi.fn(),
  submissionFindFirst: vi.fn(),
  submissionCreate: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    quiz: { findUnique: mocks.quizFindUnique },
    enrollment: { findFirst: mocks.enrollmentFindFirst },
    quizSubmission: {
      findFirst: mocks.submissionFindFirst,
      create: mocks.submissionCreate,
    },
  },
}));

import { POST } from './route';

describe('POST /api/quizzes/[id]/submit', () => {
  beforeEach(() => {
    mocks.auth.mockReset().mockResolvedValue({ userId: 'clerk-student-id' });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'database-student-id',
      clerkId: 'clerk-student-id',
      role: 'STUDENT',
    });
    mocks.quizFindUnique.mockReset().mockResolvedValue({
      id: 'quiz-id',
      isPublished: true,
      dueDate: null,
      courseId: 'course-id',
      course: { id: 'course-id', programme: { institutionId: 'institution-id' } },
    });
    mocks.enrollmentFindFirst.mockReset().mockResolvedValue({ id: 'enrollment-id' });
    mocks.submissionFindFirst.mockReset().mockResolvedValue(null);
    mocks.submissionCreate.mockReset().mockResolvedValue({ id: 'submission-id' });
  });

  it('uses the Clerk ID for enrollment and quiz-submission records', async () => {
    const request = new NextRequest('http://localhost/api/quizzes/quiz-id/submit', {
      method: 'POST',
      body: JSON.stringify({ responseId: 'response-id' }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'quiz-id' }),
    });

    expect(response.status).toBe(201);
    expect(mocks.enrollmentFindFirst).toHaveBeenCalledWith({
      where: { userId: 'clerk-student-id', courseId: 'course-id' },
    });
    expect(mocks.submissionFindFirst).toHaveBeenCalledWith({
      where: { quizId: 'quiz-id', userId: 'clerk-student-id' },
    });
    expect(mocks.submissionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        quizId: 'quiz-id',
        userId: 'clerk-student-id',
      }),
    });
  });
});