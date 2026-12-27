import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  assessmentFindUnique: vi.fn(),
  attemptFindMany: vi.fn(),
  attemptFindFirst: vi.fn(),
  attemptUpdate: vi.fn(),
  formResponseFindMany: vi.fn(),
  formResponseFindFirst: vi.fn(),
  formResponseUpdate: vi.fn(),
  answerUpsert: vi.fn(),
  transaction: vi.fn(),
  checkCourseManageAccess: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/auth/course-access', () => ({
  checkCourseManageAccess: mocks.checkCourseManageAccess,
}));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    assessment: { findUnique: mocks.assessmentFindUnique },
    assessmentAttempt: {
      findMany: mocks.attemptFindMany,
      findFirst: mocks.attemptFindFirst,
      update: mocks.attemptUpdate,
    },
    answer: {
      upsert: mocks.answerUpsert,
    },
    formResponse: {
      findMany: mocks.formResponseFindMany,
      findFirst: mocks.formResponseFindFirst,
      update: mocks.formResponseUpdate,
    },
    $transaction: mocks.transaction,
  },
}));

import { GET, PUT } from './route';

const params = Promise.resolve({ id: 'assess-1' });

const assessmentInstA = {
  id: 'assess-1',
  mode: 'NATIVE',
  passingScore: 50,
  passMarkOverride: false,
  course: {
    id: 'course-a',
    programme: { institutionId: 'inst-a' },
  },
};

describe('/api/admin/assessments/[id]/submissions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assessmentFindUnique.mockResolvedValue(assessmentInstA);
    mocks.checkCourseManageAccess.mockResolvedValue({ allowed: true, courseId: 'course-a', institutionId: 'inst-a' });
    mocks.attemptFindMany.mockResolvedValue([]);
    mocks.attemptFindFirst.mockResolvedValue({ id: 'att-1', totalPoints: 20 });
    mocks.attemptUpdate.mockImplementation(async ({ data }) => ({ id: 'att-1', ...data }));
    mocks.formResponseFindFirst.mockResolvedValue({ id: 'fr-1', total: 20 });
    mocks.formResponseUpdate.mockImplementation(async ({ data }) => ({ id: 'fr-1', ...data }));
  });

  it('blocks cross-institution ADMIN on GET (403)', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-admin-b',
      role: 'ADMIN',
      user: { id: 'db-admin-b', role: 'ADMIN', institutionId: 'inst-b' },
    });

    const req = new NextRequest('http://localhost/api/admin/assessments/assess-1/submissions');
    const res = await GET(req, { params });
    expect(res.status).toBe(403);
    expect(mocks.attemptFindMany).not.toHaveBeenCalled();
  });

  it('blocks cross-institution ADMIN on PUT (403)', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-admin-b',
      role: 'ADMIN',
      user: { id: 'db-admin-b', role: 'ADMIN', institutionId: 'inst-b' },
    });

    const req = new NextRequest('http://localhost/api/admin/assessments/assess-1/submissions', {
      method: 'PUT',
      body: JSON.stringify({ submissionId: 'att-1', score: 15, total: 20 }),
    });
    const res = await PUT(req, { params });
    expect(res.status).toBe(403);
    expect(mocks.attemptUpdate).not.toHaveBeenCalled();
  });

  it('blocks unassigned TUTOR on PUT (403)', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-tutor-other',
      role: 'TUTOR',
      user: { id: 'db-tutor-other', role: 'TUTOR', institutionId: 'inst-a' },
    });
    mocks.checkCourseManageAccess.mockResolvedValue({ allowed: false, reason: 'forbidden' });

    const req = new NextRequest('http://localhost/api/admin/assessments/assess-1/submissions', {
      method: 'PUT',
      body: JSON.stringify({ submissionId: 'att-1', score: 10, total: 20 }),
    });
    const res = await PUT(req, { params });
    expect(res.status).toBe(403);
    expect(mocks.attemptUpdate).not.toHaveBeenCalled();
  });

  it('rejects negative scores (400)', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-admin-a',
      role: 'ADMIN',
      user: { id: 'db-admin-a', role: 'ADMIN', institutionId: 'inst-a' },
    });

    const req = new NextRequest('http://localhost/api/admin/assessments/assess-1/submissions', {
      method: 'PUT',
      body: JSON.stringify({ submissionId: 'att-1', score: -1, total: 20 }),
    });
    const res = await PUT(req, { params });
    expect(res.status).toBe(400);
    expect(mocks.attemptUpdate).not.toHaveBeenCalled();
  });

  it('rejects scores above total marks (400)', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-admin-a',
      role: 'ADMIN',
      user: { id: 'db-admin-a', role: 'ADMIN', institutionId: 'inst-a' },
    });

    const req = new NextRequest('http://localhost/api/admin/assessments/assess-1/submissions', {
      method: 'PUT',
      body: JSON.stringify({ submissionId: 'att-1', score: 21, total: 20 }),
    });
    const res = await PUT(req, { params });
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.error).toMatch(/cannot exceed/i);
    expect(mocks.attemptUpdate).not.toHaveBeenCalled();
  });

  it('rejects scores above stored attempt totalPoints when total is omitted (400)', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-admin-a',
      role: 'ADMIN',
      user: { id: 'db-admin-a', role: 'ADMIN', institutionId: 'inst-a' },
    });
    mocks.attemptFindFirst.mockResolvedValue({ id: 'att-1', totalPoints: 10 });

    const req = new NextRequest('http://localhost/api/admin/assessments/assess-1/submissions', {
      method: 'PUT',
      body: JSON.stringify({ submissionId: 'att-1', score: 12 }),
    });
    const res = await PUT(req, { params });
    expect(res.status).toBe(400);
    expect(mocks.attemptUpdate).not.toHaveBeenCalled();
  });

  it('returns 404 if submissionId does not belong to the assessment', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-admin-a',
      role: 'ADMIN',
      user: { id: 'db-admin-a', role: 'ADMIN', institutionId: 'inst-a' },
    });
    mocks.attemptFindFirst.mockResolvedValue(null);

    const req = new NextRequest('http://localhost/api/admin/assessments/assess-1/submissions', {
      method: 'PUT',
      body: JSON.stringify({ submissionId: 'att-other', score: 5, total: 10 }),
    });
    const res = await PUT(req, { params });
    expect(res.status).toBe(404);
    expect(mocks.attemptUpdate).not.toHaveBeenCalled();
  });

  it('grades a valid submission using the MU scale (49% D+ fail, 50% C pass, 85% A, 86% A+)', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-admin-a',
      role: 'ADMIN',
      user: { id: 'db-admin-a', role: 'ADMIN', institutionId: 'inst-a' },
    });

    const cases = [
      { score: 49, total: 100, pct: 49, grade: 'D+', points: 0, passed: false },
      { score: 50, total: 100, pct: 50, grade: 'C', points: 0.25, passed: true },
      { score: 85, total: 100, pct: 85, grade: 'A', points: 2.0, passed: true },
      { score: 86, total: 100, pct: 86, grade: 'A+', points: 2.5, passed: true },
    ];

    for (const c of cases) {
      const req = new NextRequest('http://localhost/api/admin/assessments/assess-1/submissions', {
        method: 'PUT',
        body: JSON.stringify({ submissionId: 'att-1', score: c.score, total: c.total }),
      });
      const res = await PUT(req, { params });
      const body = await res.json();
      expect(res.status).toBe(200);
      expect(body.percentage).toBe(c.pct);
      expect(body.gradeLetter).toBe(c.grade);
      expect(body.gradePoints).toBe(c.points);
      expect(body.passed).toBe(c.passed);
      expect(body.gradedBy).toBe('clerk-admin-a');
    }
  });

  it('marks each essay and upload separately with feedback and calculates total automatically', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-tutor-a',
      role: 'TUTOR',
      user: { id: 'db-tutor-a', role: 'TUTOR', institutionId: 'inst-a' },
    });
    mocks.assessmentFindUnique.mockResolvedValue({
      ...assessmentInstA,
      questions: [
        { id: 'q-mcq', type: 'MULTIPLE_CHOICE', points: 4 },
        { id: 'q-essay', type: 'ESSAY', points: 4 },
        { id: 'q-file', type: 'FILE_UPLOAD', points: 2 },
      ],
    });
    mocks.attemptFindFirst.mockResolvedValue({
      id: 'att-1',
      totalPoints: 10,
      normalizedAnswers: [
        { questionId: 'q-mcq', pointsEarned: 4, feedback: null },
      ],
    });
    mocks.answerUpsert.mockResolvedValue({});
    mocks.transaction.mockImplementation(async (cb) =>
      cb({
        answer: { upsert: mocks.answerUpsert },
        assessmentAttempt: { update: mocks.attemptUpdate },
      }),
    );

    const req = new NextRequest('http://localhost/api/admin/assessments/assess-1/submissions', {
      method: 'PUT',
      body: JSON.stringify({
        submissionId: 'att-1',
        questionMarks: [
          { questionId: 'q-essay', pointsEarned: 3, feedback: 'Clear Big-O explanation.' },
          { questionId: 'q-file', pointsEarned: 2, feedback: 'Clean ER diagram.' },
        ],
        mode: 'NATIVE',
      }),
    });

    const res = await PUT(req, { params });
    const body = await res.json();
    expect(res.status).toBe(200);
    // Auto subtotal (4) + Essay (3) + File Upload (2) = 9 / 10 = 90% (A+, 2.5, passed)
    expect(body.score).toBe(9);
    expect(body.totalPoints).toBe(10);
    expect(body.percentage).toBe(90);
    expect(body.gradeLetter).toBe('A+');
    expect(body.gradePoints).toBe(2.5);
    expect(body.passed).toBe(true);
    expect(mocks.answerUpsert).toHaveBeenCalledTimes(2);
    expect(mocks.answerUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        questionId: 'q-essay',
        pointsEarned: 3,
        feedback: 'Clear Big-O explanation.',
      }),
    }));
    expect(mocks.answerUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        questionId: 'q-file',
        pointsEarned: 2,
        feedback: 'Clean ER diagram.',
      }),
    }));
  });

  it('rejects per-question mark exceeding that question max points (400)', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-admin-a',
      role: 'ADMIN',
      user: { id: 'db-admin-a', role: 'ADMIN', institutionId: 'inst-a' },
    });
    mocks.assessmentFindUnique.mockResolvedValue({
      ...assessmentInstA,
      questions: [{ id: 'q-essay', type: 'ESSAY', points: 4 }],
    });
    mocks.attemptFindFirst.mockResolvedValue({
      id: 'att-1',
      totalPoints: 4,
      normalizedAnswers: [],
    });

    const req = new NextRequest('http://localhost/api/admin/assessments/assess-1/submissions', {
      method: 'PUT',
      body: JSON.stringify({
        submissionId: 'att-1',
        questionMarks: [{ questionId: 'q-essay', pointsEarned: 5 }],
        mode: 'NATIVE',
      }),
    });
    const res = await PUT(req, { params });
    expect(res.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
