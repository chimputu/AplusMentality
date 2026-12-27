import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { gradeAssessment } from '@/lib/grade-assessment';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  getAuthUser: vi.fn(),
  userFindUnique: vi.fn(),
  attemptFindUnique: vi.fn(),
  attemptFindFirst: vi.fn(),
  attemptUpdateMany: vi.fn(),
  attemptFindUniqueOrThrow: vi.fn(),
  assessmentFindUnique: vi.fn(),
  transaction: vi.fn(),
  tx: {
    assessmentAttempt: {
      updateMany: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
    answer: {
      upsert: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    formResponse: { create: vi.fn() },
  },
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    enrollment: { findFirst: vi.fn().mockResolvedValue({ id: 'enr-1', status: 'ACTIVE' }) },
    assessmentAttempt: {
      findUnique: mocks.attemptFindUnique,
      findFirst: mocks.attemptFindFirst,
      updateMany: mocks.attemptUpdateMany,
      findUniqueOrThrow: mocks.attemptFindUniqueOrThrow,
    },
    assessment: { findUnique: mocks.assessmentFindUnique },
    $transaction: mocks.transaction,
  },
}));

import { submitAttempt } from '@/lib/actions/attempts';
import { POST as submitRoutePOST } from '@/app/api/student/assessments/[id]/submit/route';

describe('grading parity between submitAttempt and /api/student/assessments/[id]/submit', () => {
  const questions = [
    {
      id: 'q-mcq',
      type: 'MULTIPLE_CHOICE',
      points: 2,
      isRequired: true,
      correctId: 'opt-b',
      options: [
        { id: 'opt-a', text: '3', isCorrect: false },
        { id: 'opt-b', text: '4', isCorrect: true },
      ],
      questionOptions: [],
    },
    {
      id: 'q-num',
      type: 'NUMERIC',
      points: 3,
      isRequired: true,
      correctNumber: 3.14,
      tolerance: 0.02,
      questionOptions: [],
    },
    {
      id: 'q-match',
      type: 'MATCHING',
      points: 4,
      isRequired: true,
      matchingPairs: [
        { left: 'A', right: '1' },
        { left: 'B', right: '2' },
      ],
      questionOptions: [],
    },
    {
      id: 'q-short',
      type: 'SHORT_ANSWER',
      points: 1,
      isRequired: true,
      acceptedAnswers: ['Lusaka'],
      correctText: null,
      questionOptions: [],
    },
  ];

  const answers = [
    { questionId: 'q-mcq', selectedOptionId: 'opt-b' },
    { questionId: 'q-num', numericAnswer: 3.15 },
    { questionId: 'q-match', matchingAnswer: [{ left: 'A', right: '1' }, { left: 'B', right: 'wrong' }] },
    { questionId: 'q-short', textAnswer: 'lusaka' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    const student = { id: 'db-1', clerkId: 'clerk-1', role: 'STUDENT', institutionId: 'inst-1' };
    mocks.auth.mockResolvedValue({ userId: 'clerk-1' });
    mocks.getAuthUser.mockResolvedValue({ userId: 'clerk-1', role: 'STUDENT', user: student });
    mocks.userFindUnique.mockResolvedValue(student);
    mocks.transaction.mockImplementation(async (cb) => cb(mocks.tx));
    mocks.tx.assessmentAttempt.updateMany.mockResolvedValue({ count: 1 });
    mocks.tx.assessmentAttempt.findMany.mockResolvedValue([]);
    mocks.tx.answer.upsert.mockResolvedValue({});
    mocks.tx.answer.update.mockResolvedValue({});
  });

  it('produces identical score, totalPoints, percentage, passed, gradeLetter, and gradePoints', async () => {
    const expected = gradeAssessment({
      questions,
      answers,
      passingScore: 50,
      passMarkOverride: false,
    });

    // 1. submitAttempt path
    const answersMap = Object.fromEntries(
      answers.map(({ questionId, ...rest }) => [questionId, rest])
    );
    const startedAt = new Date(Date.now() - 60_000);
    mocks.attemptFindFirst.mockResolvedValueOnce({
      id: 'att-1',
      assessmentId: 'asm-1',
      userId: 'clerk-1',
      startedAt,
      submittedAt: null,
      answers: answersMap,
      assessment: {
        id: 'asm-1',
        passingScore: 50,
        passMarkOverride: false,
        openAt: null,
        closeAt: null,
        dueDate: null,
        timeLimit: null,
        questions,
      },
    });
    let capturedAttemptUpdate: Record<string, unknown> = {};
    mocks.attemptUpdateMany.mockImplementationOnce(async ({ data }) => {
      capturedAttemptUpdate = data;
      return { count: 1 };
    });
    mocks.attemptFindUniqueOrThrow.mockImplementationOnce(async () => ({
      id: 'att-1',
      ...capturedAttemptUpdate,
    }));

    const actionResult = await submitAttempt('att-1');

    // 2. HTTP submit route path
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'att-2',
      assessmentId: 'asm-1',
      userId: 'clerk-1',
      startedAt,
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.assessmentFindUnique.mockResolvedValueOnce({
      id: 'asm-1',
      mode: 'NATIVE',
      passingScore: 50,
      passMarkOverride: false,
      allowPartialSubmission: false,
      keepBestScore: false,
      openAt: null,
      closeAt: null,
      dueDate: null,
      timeLimit: null,
      course: { id: 'course-1', programme: { institutionId: 'inst-1' } },
      questions,
    });
    mocks.tx.answer.findMany.mockResolvedValueOnce(
      answers.map((a) => ({
        questionId: a.questionId,
        selectedOptionId: a.selectedOptionId ?? null,
        textAnswer: a.textAnswer ?? null,
        numericAnswer: a.numericAnswer ?? null,
        matchingAnswer: a.matchingAnswer ?? null,
      }))
    );
    let capturedRouteUpdate: Record<string, unknown> = {};
    mocks.tx.assessmentAttempt.update.mockImplementationOnce(async ({ data }) => {
      capturedRouteUpdate = data;
      return { id: 'att-2', ...data };
    });

    const routeRes = await submitRoutePOST(
      new NextRequest('http://localhost/api/student/assessments/asm-1/submit', {
        method: 'POST',
        body: JSON.stringify({ attemptId: 'att-2', answers }),
      }),
      { params: Promise.resolve({ id: 'asm-1' }) }
    );
    expect(routeRes.status).toBe(200);

    // Compare both paths against expected
    expect(actionResult.score).toBe(expected.score); // 2 + 3 + 2 + 1 = 8
    expect(actionResult.totalPoints).toBe(expected.totalPoints); // 10
    expect(actionResult.percentage).toBe(expected.percentage); // 80
    expect(actionResult.passed).toBe(expected.passed); // true
    expect(actionResult.gradeLetter).toBe(expected.gradeLetter); // 'A'
    expect(actionResult.gradePoints).toBe(expected.gradePoints); // 2.0

    expect(capturedRouteUpdate.score).toBe(actionResult.score);
    expect(capturedRouteUpdate.totalPoints).toBe(actionResult.totalPoints);
    expect(capturedRouteUpdate.percentage).toBe(actionResult.percentage);
    expect(capturedRouteUpdate.passed).toBe(actionResult.passed);
    expect(capturedRouteUpdate.gradeLetter).toBe(actionResult.gradeLetter);
    expect(capturedRouteUpdate.gradePoints).toBe(actionResult.gradePoints);
  });
});
