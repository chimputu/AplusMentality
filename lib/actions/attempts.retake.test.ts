import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  revalidatePath: vi.fn(),
  userFindUnique: vi.fn(),
  enrollmentFindFirst: vi.fn(),
  assessmentFindUnique: vi.fn(),
  attemptFindFirst: vi.fn(),
  attemptCount: vi.fn(),
  attemptCreate: vi.fn(),
  attemptUpdate: vi.fn(),
  attemptUpdateMany: vi.fn(),
  attemptFindUniqueOrThrow: vi.fn(),
  attemptFindUnique: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    enrollment: { findFirst: mocks.enrollmentFindFirst },
    assessment: { findUnique: mocks.assessmentFindUnique },
    assessmentAttempt: {
      findFirst: mocks.attemptFindFirst,
      count: mocks.attemptCount,
      create: mocks.attemptCreate,
      update: mocks.attemptUpdate,
      updateMany: mocks.attemptUpdateMany,
      findUniqueOrThrow: mocks.attemptFindUniqueOrThrow,
      findUnique: mocks.attemptFindUnique,
    },
    $transaction: mocks.transaction,
  },
}));

import { startAttempt, saveAnswer, submitAttempt, finalizeSavedAttempt } from './attempts';

describe('full retake flow on a closed assessment', () => {
  const now = Date.now();
  const closedAssessment = {
    id: 'a-closed',
    courseId: 'c-1',
    isPublished: true,
    openAt: new Date(now - 7 * 86_400_000), // opened 7 days ago
    closeAt: new Date(now - 2 * 86_400_000), // closed 2 days ago
    dueDate: new Date(now - 2 * 86_400_000),
    timeLimit: 30,
    attemptsMax: 1,
    passingScore: 50,
    passMarkOverride: false,
    course: { id: 'c-1', programme: { institutionId: 'inst-1' } },
    retakeWindows: [
      {
        id: 'rw-1',
        title: 'Carried Cohort Retake',
        openAt: new Date(now - 3_600_000), // opened 1 hour ago
        closeAt: new Date(now + 3_600_000), // closes 1 hour from now
        extraAttempts: 1,
        studentIds: [],
        appliesToCarried: true,
      },
    ],
    questions: [
      {
        id: 'q1',
        order: 1,
        type: 'MULTIPLE_CHOICE',
        points: 2,
        correctId: 'opt-b',
        correctText: null,
        acceptedAnswers: [],
        correctNumber: null,
        tolerance: null,
        options: [
          { id: 'opt-a', text: 'Wrong', isCorrect: false },
          { id: 'opt-b', text: 'Right', isCorrect: true },
        ],
        questionOptions: [
          { id: 'opt-a', text: 'Wrong', isCorrect: false, order: 0 },
          { id: 'opt-b', text: 'Right', isCorrect: true, order: 1 },
        ],
        matchingPairs: null,
        explanation: 'Because B is right.',
      },
    ],
  };

  let storedAttempt: {
    id: string;
    assessmentId: string;
    userId: string;
    startedAt: Date;
    submittedAt: Date | null;
    autoSubmitted: boolean;
    answers: Record<string, unknown> | null;
    score: number | null;
    totalPoints: number | null;
    percentage: number | null;
    passed: boolean | null;
    gradeLetter: string | null;
    gradePoints: number | null;
    graderVersion: string | null;
  };

  beforeEach(() => {
    storedAttempt = {
      id: 'att-retake-2',
      assessmentId: 'a-closed',
      userId: 'clerk-carried',
      startedAt: new Date(now - 60_000),
      submittedAt: null,
      autoSubmitted: false,
      answers: {},
      score: null,
      totalPoints: null,
      percentage: null,
      passed: null,
      gradeLetter: null,
      gradePoints: null,
      graderVersion: null,
    };

    mocks.auth.mockReset().mockResolvedValue({ userId: 'clerk-carried' });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'db-carried',
      clerkId: 'clerk-carried',
      role: 'STUDENT',
      institutionId: 'inst-1',
      name: 'Alice Banda',
      firstName: 'Alice',
    });
    mocks.enrollmentFindFirst.mockReset().mockResolvedValue({
      id: 'enr-1',
      courseId: 'c-1',
      userId: 'clerk-carried',
      status: 'CARRIED',
    });
    mocks.assessmentFindUnique.mockReset().mockResolvedValue(closedAssessment);
    mocks.attemptCount.mockReset().mockResolvedValue(1); // already used 1 attempt; extraAttempts allows #2
    mocks.attemptFindFirst.mockReset().mockResolvedValue(null);
    mocks.attemptCreate.mockReset().mockImplementation(async () => storedAttempt);
    mocks.attemptUpdate.mockReset().mockImplementation(async ({ data }) => {
      storedAttempt = { ...storedAttempt, ...data };
      return storedAttempt;
    });
    mocks.attemptUpdateMany.mockReset().mockImplementation(async ({ data }) => {
      storedAttempt = { ...storedAttempt, ...data };
      return { count: 1 };
    });
    mocks.attemptFindUniqueOrThrow.mockReset().mockImplementation(async () => storedAttempt);
    mocks.attemptFindUnique.mockReset().mockImplementation(async () => storedAttempt);
    mocks.transaction.mockReset().mockImplementation(async (cb) =>
      cb({
        assessmentAttempt: {
          count: mocks.attemptCount,
          findFirst: mocks.attemptFindFirst,
          create: mocks.attemptCreate,
        },
      }),
    );
  });

  it('starts, saves, submits, and grades a retake of a closed assessment via an active RetakeWindow', async () => {
    // 1. Start retake (attempt #2 allowed by extraAttempts: 1, inside retake window)
    const started = await startAttempt('a-closed');
    expect(started.attemptId).toBe('att-retake-2');
    expect(started.remainingSeconds).toBeGreaterThan(0);

    // 2. Guard: finalizeSavedAttempt must NOT prematurely close it while retake window is open
    mocks.attemptFindFirst.mockResolvedValueOnce({
      ...storedAttempt,
      assessment: closedAssessment,
    });
    await finalizeSavedAttempt('att-retake-2', 'clerk-carried', new Date(now));
    expect(mocks.attemptUpdateMany).not.toHaveBeenCalled();

    // 3. Save answer inside the retake window
    mocks.attemptFindFirst.mockResolvedValueOnce({
      ...storedAttempt,
      assessment: closedAssessment,
    });
    const saved = await saveAnswer({
      attemptId: 'att-retake-2',
      questionId: 'q1',
      selectedOptionId: 'opt-b',
    });
    expect(saved.success).toBe(true);

    // 4. Submit inside the retake window and confirm it is graded (not lateFinalized / autoSubmitted)
    mocks.attemptFindFirst.mockResolvedValueOnce({
      ...storedAttempt,
      assessment: closedAssessment,
    });
    const submitted = await submitAttempt('att-retake-2');
    expect(submitted.autoSubmitted).toBe(false);
    expect(submitted.lateFinalized).toBe(false);
    expect(submitted.score).toBe(2);
    expect(submitted.totalPoints).toBe(2);
    expect(submitted.percentage).toBe(100);
    expect(submitted.passed).toBe(true);
    expect(submitted.gradeLetter).toBe('A+');
    expect(mocks.attemptCreate).toHaveBeenCalledWith({
      data: {
        assessmentId: 'a-closed',
        userId: 'clerk-carried',
        attemptNumber: 1,
      },
    });
  });

  it('sets attemptNumber to highest existing attemptNumber + 1 on retake', async () => {
    mocks.attemptCount.mockResolvedValueOnce(1);
    // First call: openAttempt check (none); second call inside tx: existingAttempt check (none);
    // third call inside tx: maxAttempt lookup (returns 3)
    mocks.attemptFindFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ attemptNumber: 3 });
    mocks.attemptCreate.mockResolvedValueOnce({ ...storedAttempt, id: 'att-4', attemptNumber: 4 });

    const started = await startAttempt('a-closed');
    expect(started.attemptId).toBe('att-4');
    expect(mocks.attemptCreate).toHaveBeenCalledWith({
      data: {
        assessmentId: 'a-closed',
        userId: 'clerk-carried',
        attemptNumber: 4,
      },
    });
  });

  it('handles two simultaneous startAttempt calls without duplicate attemptNumbers', async () => {
    const winningAttempt = { ...storedAttempt, id: 'att-win', attemptNumber: 2 };
    let txCalls = 0;

    mocks.transaction.mockImplementation(async (cb) => {
      txCalls += 1;
      if (txCalls === 1) {
        return cb({
          assessmentAttempt: {
            count: vi.fn().mockResolvedValue(1),
            findFirst: vi
              .fn()
              .mockResolvedValueOnce(null) // no existing open attempt
              .mockResolvedValueOnce({ attemptNumber: 1 }), // max attemptNumber = 1
            create: mocks.attemptCreate.mockResolvedValueOnce(winningAttempt),
          },
        });
      }
      // Second concurrent call hits a Serializable conflict, then falls back to winner
      throw new Error('P2034: Transaction failed due to a write conflict or a deadlock');
    });

    // openAttempt checks before tx (none for both), then fallback check after P2034 returns winningAttempt
    mocks.attemptFindFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winningAttempt);

    const [first, second] = await Promise.all([
      startAttempt('a-closed'),
      startAttempt('a-closed'),
    ]);

    expect(first.attemptId).toBe('att-win');
    expect(second.attemptId).toBe('att-win');
    expect(mocks.attemptCreate).toHaveBeenCalledTimes(1);
    expect(mocks.attemptCreate).toHaveBeenCalledWith({
      data: {
        assessmentId: 'a-closed',
        userId: 'clerk-carried',
        attemptNumber: 2,
      },
    });
  });
});
