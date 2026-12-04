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
      updateMany: vi.fn(),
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
      keepBestScore: false,
      mode: 'NATIVE',
    });
    mocks.formResponseCreate.mockReset().mockResolvedValue({ id: 'response-id' });
    mocks.transaction.mockReset().mockImplementation(async (callback) => callback(mocks.tx));
    mocks.tx.assessmentAttempt.findUnique.mockReset().mockResolvedValue({ id: 'attempt-id' });
    mocks.tx.assessmentAttempt.updateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.tx.formResponse.create.mockReset().mockResolvedValue({ id: 'response-id' });
    mocks.gradeAssessment.mockReset().mockReturnValue({
      score: 0,
      totalPoints: 0,
      percentage: 0,
      passed: false,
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

  it('conditionally claims a matching attempt and commits its submission', async () => {
    mocks.attemptFindUnique.mockResolvedValueOnce({
      id: 'attempt-id',
      assessmentId: 'route-assessment-id',
      userId: 'clerk-student-id',
      submittedAt: null,
      autoSubmitted: false,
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
    expect(mocks.tx.assessmentAttempt.findUnique).not.toHaveBeenCalled();
  });

  it('creates a form response under the Clerk ID in the same submission transaction', async () => {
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

    expect(response.status).toBe(200);
    expect(mocks.tx.formResponse.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        assessmentId: 'route-assessment-id',
        userId: 'clerk-student-id',
      }),
    });
  });
});