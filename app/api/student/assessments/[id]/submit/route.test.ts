import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  userFindUnique: vi.fn(),
  attemptFindUnique: vi.fn(),
  attemptUpdate: vi.fn(),
  assessmentFindUnique: vi.fn(),
  formResponseCreate: vi.fn(),
  transaction: vi.fn(),
  gradeAssessment: vi.fn(),
  tx: {
    assessmentAttempt: {
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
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

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    assessmentAttempt: {
      findUnique: mocks.attemptFindUnique,
      update: mocks.attemptUpdate,
    },
    assessment: { findUnique: mocks.assessmentFindUnique },
    formResponse: { create: mocks.formResponseCreate },
    $transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/grade-assessment', () => ({ gradeAssessment: mocks.gradeAssessment }));

import { POST } from './route';

describe('POST /api/student/assessments/[id]/submit', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({ userId: 'clerk-student-id' });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'database-student-id',
      clerkId: 'clerk-student-id',
      institutionId: 'inst-1',
      role: 'STUDENT',
    });
    mocks.attemptFindUnique.mockReset().mockResolvedValue({
      id: 'attempt-id',
      assessmentId: 'different-assessment-id',
      userId: 'clerk-student-id',
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.attemptUpdate.mockReset().mockResolvedValue({ id: 'attempt-id' });
    mocks.assessmentFindUnique.mockReset().mockResolvedValue({
      id: 'route-assessment-id',
      questions: [],
      passingScore: 50,
      passMarkOverride: false,
      allowPartialSubmission: false,
      keepBestScore: false,
      mode: 'NATIVE',
    });
    mocks.formResponseCreate.mockReset().mockResolvedValue({ id: 'response-id' });
    mocks.transaction.mockReset().mockImplementation(async (callback) => callback(mocks.tx));
    mocks.tx.assessmentAttempt.findUnique.mockReset().mockResolvedValue({ id: 'attempt-id' });
    mocks.tx.assessmentAttempt.update.mockReset().mockResolvedValue({ id: 'attempt-id' });
    mocks.tx.assessmentAttempt.updateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.tx.assessmentAttempt.findMany.mockReset().mockResolvedValue([]);
    mocks.tx.answer.upsert.mockReset().mockResolvedValue({});
    mocks.tx.answer.findMany.mockReset().mockResolvedValue([]);
    mocks.tx.answer.update.mockReset().mockResolvedValue({});
    mocks.tx.formResponse.create.mockReset().mockResolvedValue({ id: 'response-id' });
    mocks.gradeAssessment.mockReset().mockReturnValue({
      score: 0,
      totalPoints: 0,
      percentage: 0,
      passed: false,
      gradeLetter: 'D',
      gradePoints: 0,
      graderVersion: '2.0.0-mu',
      needsManualGrading: false,
      breakdown: [],
    });
  });

  it('rejects an attempt submitted under a different assessment id', async () => {
    const request = new NextRequest('http://localhost/api/student/assessments/route-assessment-id/submit', {
      method: 'POST',
      body: JSON.stringify({ attemptId: 'attempt-id', answers: [] }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'route-assessment-id' }),
    });

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'Attempt does not belong to this assessment' });
    expect(mocks.assessmentFindUnique).not.toHaveBeenCalled();
    expect(mocks.gradeAssessment).not.toHaveBeenCalled();
    expect(mocks.attemptUpdate).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('conditionally claims a matching attempt and commits its submission with MU grade fields', async () => {
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'attempt-id',
      assessmentId: 'route-assessment-id',
      userId: 'clerk-student-id',
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.gradeAssessment.mockReturnValueOnce({
      score: 7,
      totalPoints: 10,
      percentage: 70,
      passed: true,
      gradeLetter: 'B+',
      gradePoints: 1.5,
      graderVersion: '2.0.0-mu',
      needsManualGrading: false,
      breakdown: [],
    });

    const request = new NextRequest('http://localhost/api/student/assessments/route-assessment-id/submit', {
      method: 'POST',
      body: JSON.stringify({ attemptId: 'attempt-id', answers: [] }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'route-assessment-id' }),
    });

    expect(response.status).toBe(200);
    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(mocks.tx.assessmentAttempt.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'attempt-id',
        userId: 'clerk-student-id',
        assessmentId: 'route-assessment-id',
        submittedAt: null,
        autoSubmitted: false,
      },
    }));
    expect(mocks.tx.assessmentAttempt.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'attempt-id' },
      data: expect.objectContaining({
        score: 7,
        totalPoints: 10,
        percentage: 70,
        passed: true,
        gradeLetter: 'B+',
        gradePoints: 1.5,
        graderVersion: '2.0.0-mu',
      }),
    }));
  });

  it('returns a conflict when another request has already claimed the attempt', async () => {
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'attempt-id',
      assessmentId: 'route-assessment-id',
      userId: 'clerk-student-id',
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.tx.assessmentAttempt.updateMany.mockResolvedValueOnce({ count: 0 });

    const request = new NextRequest('http://localhost/api/student/assessments/route-assessment-id/submit', {
      method: 'POST',
      body: JSON.stringify({ attemptId: 'attempt-id', answers: [] }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'route-assessment-id' }),
    });

    expect(response.status).toBe(409);
    expect(mocks.tx.assessmentAttempt.update).not.toHaveBeenCalled();
  });

  it('rejects answers whose questionId does not belong to this assessment', async () => {
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'attempt-id',
      assessmentId: 'route-assessment-id',
      userId: 'clerk-student-id',
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.assessmentFindUnique.mockResolvedValueOnce({
      id: 'route-assessment-id',
      questions: [{ id: 'q-1', type: 'MULTIPLE_CHOICE', points: 1, isRequired: true }],
      passingScore: 50,
      keepBestScore: false,
      mode: 'NATIVE',
    });

    const request = new NextRequest('http://localhost/api/student/assessments/route-assessment-id/submit', {
      method: 'POST',
      body: JSON.stringify({
        attemptId: 'attempt-id',
        answers: [{ questionId: 'foreign-q', selectedOptionId: 'a' }],
      }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'route-assessment-id' }),
    });

    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('rejects duplicate questionIds in submitted answers', async () => {
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'attempt-id',
      assessmentId: 'route-assessment-id',
      userId: 'clerk-student-id',
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.assessmentFindUnique.mockResolvedValueOnce({
      id: 'route-assessment-id',
      questions: [{ id: 'q-1', type: 'MULTIPLE_CHOICE', points: 1, isRequired: true }],
      passingScore: 50,
      keepBestScore: false,
      mode: 'NATIVE',
    });

    const request = new NextRequest('http://localhost/api/student/assessments/route-assessment-id/submit', {
      method: 'POST',
      body: JSON.stringify({
        attemptId: 'attempt-id',
        answers: [
          { questionId: 'q-1', selectedOptionId: 'a' },
          { questionId: 'q-1', selectedOptionId: 'b' },
        ],
      }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'route-assessment-id' }),
    });

    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('rejects unanswered required questions unless allowPartialSubmission is true', async () => {
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'attempt-id',
      assessmentId: 'route-assessment-id',
      userId: 'clerk-student-id',
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.assessmentFindUnique.mockResolvedValueOnce({
      id: 'route-assessment-id',
      questions: [
        { id: 'q-1', type: 'MULTIPLE_CHOICE', points: 1, isRequired: true },
        { id: 'q-2', type: 'SHORT_ANSWER', points: 2, isRequired: true },
      ],
      allowPartialSubmission: false,
      passingScore: 50,
      keepBestScore: false,
      mode: 'NATIVE',
    });

    const request = new NextRequest('http://localhost/api/student/assessments/route-assessment-id/submit', {
      method: 'POST',
      body: JSON.stringify({
        attemptId: 'attempt-id',
        answers: [{ questionId: 'q-1', selectedOptionId: 'a' }],
      }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'route-assessment-id' }),
    });

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.missingQuestionIds).toEqual(['q-2']);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('allows partial answers when the server-side timeLimit has expired (timed auto-submit)', async () => {
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'attempt-id',
      assessmentId: 'route-assessment-id',
      userId: 'clerk-student-id',
      startedAt: new Date(Date.now() - 30 * 60_000 - 5_000), // 30m 5s elapsed
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.assessmentFindUnique.mockResolvedValueOnce({
      id: 'route-assessment-id',
      timeLimit: 30,
      questions: [
        { id: 'q-1', type: 'MULTIPLE_CHOICE', points: 1, isRequired: true },
        { id: 'q-2', type: 'SHORT_ANSWER', points: 2, isRequired: true },
      ],
      allowPartialSubmission: false,
      passingScore: 50,
      keepBestScore: false,
      mode: 'NATIVE',
    });

    const request = new NextRequest('http://localhost/api/student/assessments/route-assessment-id/submit', {
      method: 'POST',
      body: JSON.stringify({
        attemptId: 'attempt-id',
        answers: [{ questionId: 'q-1', selectedOptionId: 'a' }],
      }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'route-assessment-id' }),
    });

    expect(response.status).toBe(200);
    expect(mocks.transaction).toHaveBeenCalledOnce();
  });

  it('persists answers to Answer table and grades from stored rows', async () => {
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'attempt-id',
      assessmentId: 'route-assessment-id',
      userId: 'clerk-student-id',
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.assessmentFindUnique.mockResolvedValueOnce({
      id: 'route-assessment-id',
      questions: [{ id: 'q-1', type: 'MULTIPLE_CHOICE', points: 2, isRequired: true }],
      allowPartialSubmission: false,
      passingScore: 50,
      keepBestScore: false,
      mode: 'NATIVE',
    });
    // Stored row differs from raw body to prove grading reads from stored rows
    mocks.tx.answer.findMany.mockResolvedValueOnce([
      {
        questionId: 'q-1',
        selectedOptionId: 'stored-opt',
        textAnswer: null,
        numericAnswer: null,
        matchingAnswer: null,
      },
    ]);
    mocks.gradeAssessment.mockReturnValueOnce({
      score: 2,
      totalPoints: 2,
      percentage: 100,
      passed: true,
      gradeLetter: 'A+',
      gradePoints: 2.5,
      graderVersion: '2.0.0-mu',
      needsManualGrading: false,
      breakdown: [{ questionId: 'q-1', points: 2, earned: 2, isCorrect: true, needsManualGrading: false }],
    });

    const request = new NextRequest('http://localhost/api/student/assessments/route-assessment-id/submit', {
      method: 'POST',
      body: JSON.stringify({
        attemptId: 'attempt-id',
        answers: [{ questionId: 'q-1', selectedOptionId: 'raw-opt' }],
      }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'route-assessment-id' }),
    });

    expect(response.status).toBe(200);
    expect(mocks.tx.answer.upsert).toHaveBeenCalledOnce();
    expect(mocks.gradeAssessment).toHaveBeenCalledWith(expect.objectContaining({
      answers: [
        expect.objectContaining({
          questionId: 'q-1',
          selectedOptionId: 'stored-opt',
        }),
      ],
    }));
    expect(mocks.tx.answer.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        isCorrect: true,
        pointsEarned: 2,
      }),
    }));
  });

  it('keeps GOOGLE_FORM submission PENDING with null score (never 0)', async () => {
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'attempt-id',
      assessmentId: 'route-assessment-id',
      userId: 'clerk-student-id',
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.assessmentFindUnique.mockResolvedValueOnce({
      id: 'route-assessment-id',
      questions: [],
      passingScore: 50,
      keepBestScore: false,
      mode: 'GOOGLE_FORM',
    });

    const request = new NextRequest('http://localhost/api/student/assessments/route-assessment-id/submit', {
      method: 'POST',
      body: JSON.stringify({ attemptId: 'attempt-id', answers: [] }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'route-assessment-id' }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe('PENDING');
    expect(body.grade).toBeNull();
    expect(mocks.gradeAssessment).not.toHaveBeenCalled();
    expect(mocks.tx.assessmentAttempt.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        score: null,
        percentage: null,
        passed: null,
        gradeLetter: null,
        gradePoints: null,
        gradedAt: null,
      }),
    }));
    expect(mocks.tx.formResponse.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        assessmentId: 'route-assessment-id',
        userId: 'clerk-student-id',
        status: 'PENDING',
      }),
    });
  });

  it('on late submit after grace period, ignores new answers, grades saved Answer rows, and sets autoSubmitted: true', async () => {
    const startedAt = new Date(Date.now() - 40 * 60_000); // 40m ago
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'late-attempt-id',
      assessmentId: 'route-assessment-id',
      userId: 'clerk-student-id',
      startedAt,
      submittedAt: null,
      autoSubmitted: false,
    });
    mocks.assessmentFindUnique.mockResolvedValueOnce({
      id: 'route-assessment-id',
      mode: 'NATIVE',
      timeLimit: 30, // expired 10m ago (past 60s grace)
      passingScore: 50,
      passMarkOverride: false,
      allowPartialSubmission: false,
      keepBestScore: false,
      questions: [{ id: 'q1', type: 'MULTIPLE_CHOICE', points: 2, isRequired: true }],
    });
    mocks.tx.answer.findMany.mockResolvedValueOnce([
      {
        questionId: 'q1',
        selectedOptionId: 'saved-opt',
        textAnswer: null,
        numericAnswer: null,
        matchingAnswer: null,
      },
    ]);
    mocks.gradeAssessment.mockReturnValueOnce({
      score: 2,
      totalPoints: 2,
      percentage: 100,
      passed: true,
      gradeLetter: 'A+',
      gradePoints: 5,
      graderVersion: 'mu-v1',
      needsManualGrading: false,
      breakdown: [{ questionId: 'q1', points: 2, earned: 2, isCorrect: true, needsManualGrading: false }],
    });

    const request = new NextRequest('http://localhost/api/student/assessments/route-assessment-id/submit', {
      method: 'POST',
      body: JSON.stringify({
        attemptId: 'late-attempt-id',
        answers: [{ questionId: 'q1', selectedOptionId: 'tampered-late-opt' }],
      }),
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'route-assessment-id' }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.autoSubmitted).toBe(true);
    expect(body.lateFinalized).toBe(true);
    expect(body.ignoredNewAnswers).toBe(true);
    expect(mocks.tx.answer.upsert).not.toHaveBeenCalled();
    expect(mocks.gradeAssessment).toHaveBeenCalledWith(expect.objectContaining({
      answers: [expect.objectContaining({ questionId: 'q1', selectedOptionId: 'saved-opt' })],
    }));
    expect(mocks.tx.assessmentAttempt.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ autoSubmitted: true }),
    }));
  });
});