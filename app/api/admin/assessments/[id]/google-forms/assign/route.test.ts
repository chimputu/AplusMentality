import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  checkCourseManageAccess: vi.fn(),
  assessmentFindUnique: vi.fn(),
  formResponseFindFirst: vi.fn(),
  formResponseUpdate: vi.fn(),
  userFindUnique: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/auth/course-access', () => ({ checkCourseManageAccess: mocks.checkCourseManageAccess }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    assessment: { findUnique: mocks.assessmentFindUnique },
    formResponse: {
      findFirst: mocks.formResponseFindFirst,
      update: mocks.formResponseUpdate,
    },
    user: { findUnique: mocks.userFindUnique },
  },
}));

import { POST } from './route';

describe('POST /api/admin/assessments/[id]/google-forms/assign', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      userId: 'admin-clerk',
      role: 'ADMIN',
      user: { id: 'admin-db', institutionId: 'inst-1', role: 'ADMIN' },
    });
    mocks.checkCourseManageAccess.mockReset().mockResolvedValue({
      allowed: true,
      courseId: 'course-1',
      institutionId: 'inst-1',
    });
    mocks.assessmentFindUnique.mockReset().mockResolvedValue({
      id: 'asm-1',
      passingScore: 50,
      passMarkOverride: false,
      course: { id: 'course-1', programme: { institutionId: 'inst-1' } },
    });
    mocks.formResponseFindFirst.mockReset().mockResolvedValue({
      id: 'fr-1',
      assessmentId: 'asm-1',
      score: 76,
      total: 100,
      hasManual: false,
      email: 'student@mu.ac.zm',
      gradedAt: null,
    });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      clerkId: 'clerk-student',
      email: 'student@mu.ac.zm',
      institutionId: 'inst-1',
    });
    mocks.formResponseUpdate.mockReset().mockImplementation(async ({ data }) => ({ id: 'fr-1', ...data }));
  });

  it('assigns an UNMATCHED response to a student and computes MU grade', async () => {
    const res = await POST(
      new NextRequest('http://localhost/api/admin/assessments/asm-1/google-forms/assign', {
        method: 'POST',
        body: JSON.stringify({ formResponseId: 'fr-1', userId: 'clerk-student' }),
      }),
      { params: Promise.resolve({ id: 'asm-1' }) },
    );

    expect(res.status).toBe(200);
    expect(mocks.formResponseUpdate).toHaveBeenCalledWith({
      where: { id: 'fr-1' },
      data: expect.objectContaining({
        userId: 'clerk-student',
        status: 'GRADED',
        matchReason: null,
        percentage: 76,
        passed: true,
        gradeLetter: 'A',
        gradePoints: 2.0,
      }),
    });
  });

  it('keeps hasManual=true response as PROVISIONAL after assignment', async () => {
    mocks.formResponseFindFirst.mockResolvedValueOnce({
      id: 'fr-2',
      assessmentId: 'asm-1',
      score: 55,
      total: 100,
      hasManual: true,
      email: 'student@mu.ac.zm',
      gradedAt: null,
    });

    const res = await POST(
      new NextRequest('http://localhost/api/admin/assessments/asm-1/google-forms/assign', {
        method: 'POST',
        body: JSON.stringify({ formResponseId: 'fr-2', userId: 'clerk-student' }),
      }),
      { params: Promise.resolve({ id: 'asm-1' }) },
    );

    expect(res.status).toBe(200);
    expect(mocks.formResponseUpdate).toHaveBeenCalledWith({
      where: { id: 'fr-2' },
      data: expect.objectContaining({
        status: 'PROVISIONAL',
        passed: null,
        gradeLetter: null,
        gradePoints: null,
        gradedAt: null,
      }),
    });
  });

  it('rejects assigning a response to a student from another institution', async () => {
    mocks.userFindUnique.mockResolvedValueOnce({
      clerkId: 'other-inst-student',
      email: 'other@unza.zm',
      institutionId: 'inst-2',
    });

    const res = await POST(
      new NextRequest('http://localhost/api/admin/assessments/asm-1/google-forms/assign', {
        method: 'POST',
        body: JSON.stringify({ formResponseId: 'fr-1', userId: 'other-inst-student' }),
      }),
      { params: Promise.resolve({ id: 'asm-1' }) },
    );

    expect(res.status).toBe(403);
    expect(mocks.formResponseUpdate).not.toHaveBeenCalled();
  });

  it('rejects assigning a response whose score exceeds total', async () => {
    mocks.formResponseFindFirst.mockResolvedValueOnce({
      id: 'fr-bad',
      assessmentId: 'asm-1',
      score: 120,
      total: 100,
      hasManual: false,
      email: 'student@mu.ac.zm',
      gradedAt: null,
    });

    const res = await POST(
      new NextRequest('http://localhost/api/admin/assessments/asm-1/google-forms/assign', {
        method: 'POST',
        body: JSON.stringify({ formResponseId: 'fr-bad', userId: 'clerk-student' }),
      }),
      { params: Promise.resolve({ id: 'asm-1' }) },
    );

    expect(res.status).toBe(400);
    expect(mocks.formResponseUpdate).not.toHaveBeenCalled();
  });
});
