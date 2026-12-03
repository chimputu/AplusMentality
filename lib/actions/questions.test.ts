import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  userFindUnique: vi.fn(),
  courseFindFirst: vi.fn(),
  courseFindMany: vi.fn(),
  assessmentFindMany: vi.fn(),
  questionCreate: vi.fn(),
  questionFindFirst: vi.fn(),
  questionFindMany: vi.fn(),
  questionCount: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    course: { findFirst: mocks.courseFindFirst, findMany: mocks.courseFindMany },
    assessment: { findMany: mocks.assessmentFindMany },
    question: {
      create: mocks.questionCreate,
      findFirst: mocks.questionFindFirst,
      findMany: mocks.questionFindMany,
      count: mocks.questionCount,
    },
    $transaction: mocks.transaction,
  },
}));

describe('question bank tenant scope', () => {
  beforeEach(() => {
    mocks.auth.mockReset().mockResolvedValue({ userId: 'clerk-admin-a' });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'admin-a',
      clerkId: 'clerk-admin-a',
      role: 'ADMIN',
      institutionId: 'institution-a',
    });
    mocks.courseFindFirst.mockReset().mockResolvedValue(null);
    mocks.courseFindMany.mockReset().mockResolvedValue([{ id: 'course-a' }]);
    mocks.assessmentFindMany.mockReset().mockResolvedValue([{ id: 'assessment-a' }]);
    mocks.questionCreate.mockReset();
    mocks.questionFindFirst.mockReset().mockResolvedValue(null);
    mocks.questionFindMany.mockReset().mockResolvedValue([]);
    mocks.questionCount.mockReset().mockResolvedValue(0);
    mocks.transaction.mockReset().mockResolvedValue([[], 0]);
  });

  it('rejects creation against a course outside the admin institution', async () => {
    const { createQuestion } = await import('./questions');

    await expect(createQuestion({
      type: 'SHORT_ANSWER',
      prompt: 'Question prompt',
      courseId: 'course-b',
      acceptedAnswers: ['answer'],
    })).rejects.toThrow('Course does not belong to your institution');

    expect(mocks.questionCreate).not.toHaveBeenCalled();
    expect(mocks.courseFindFirst).toHaveBeenCalledWith({
      where: { id: 'course-b', programme: { institutionId: 'institution-a' } },
      select: { id: true },
    });
  });

  it('limits question-bank searches to institution courses and assessments', async () => {
    const { listQuestions } = await import('./questions');

    await listQuestions();

    expect(mocks.transaction).toHaveBeenCalled();
    expect(mocks.courseFindMany).toHaveBeenCalledWith({
      where: { programme: { institutionId: 'institution-a' } },
      select: { id: true },
    });
    expect(mocks.assessmentFindMany).toHaveBeenCalledWith({
      where: { course: { programme: { institutionId: 'institution-a' } } },
      select: { id: true },
    });
  });
});