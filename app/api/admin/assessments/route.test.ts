import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  checkCourseManageAccess: vi.fn(),
  assessmentCreate: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/auth/course-access', () => ({ checkCourseManageAccess: mocks.checkCourseManageAccess }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    assessment: { create: mocks.assessmentCreate },
  },
}));

import { POST } from './route';

describe('POST /api/admin/assessments MU pass mark lock', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      userId: 'admin-clerk',
      role: 'ADMIN',
      user: { id: 'admin-db', institutionId: 'inst-1' },
    });
    mocks.checkCourseManageAccess.mockReset().mockResolvedValue({
      allowed: true,
      courseId: 'course-1',
      institutionId: 'inst-1',
    });
    mocks.assessmentCreate.mockReset().mockImplementation(async ({ data }) => ({ id: 'new-id', ...data }));
  });

  it('defaults passingScore to MU_PASS_MARK (50) when omitted', async () => {
    const req = new NextRequest('http://localhost/api/admin/assessments', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Midterm',
        type: 'TEST',
        mode: 'NATIVE',
        courseId: 'course-1',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(mocks.assessmentCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        passingScore: 50,
        passMarkOverride: false,
      }),
    }));
  });

  it('rejects non-50 passingScore when passMarkOverride is not enabled', async () => {
    const req = new NextRequest('http://localhost/api/admin/assessments', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Midterm',
        type: 'TEST',
        mode: 'NATIVE',
        courseId: 'course-1',
        passingScore: 60,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mocks.assessmentCreate).not.toHaveBeenCalled();
  });

  it('allows SUPER_ADMIN to override MU_PASS_MARK with explicit passMarkOverride: true', async () => {
    mocks.getAuthUser.mockResolvedValueOnce({
      userId: 'super-clerk',
      role: 'SUPER_ADMIN',
      user: { id: 'super-db', institutionId: null },
    });

    const req = new NextRequest('http://localhost/api/admin/assessments', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Honours Exam',
        type: 'TEST',
        mode: 'NATIVE',
        courseId: 'course-1',
        passingScore: 60,
        passMarkOverride: true,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(mocks.assessmentCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        passingScore: 60,
        passMarkOverride: true,
      }),
    }));
  });

  it('forbids ADMIN from setting passMarkOverride: true', async () => {
    const req = new NextRequest('http://localhost/api/admin/assessments', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Honours Exam',
        type: 'TEST',
        mode: 'NATIVE',
        courseId: 'course-1',
        passingScore: 60,
        passMarkOverride: true,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(mocks.assessmentCreate).not.toHaveBeenCalled();
  });

  it('forbids tutors/lecturers from setting passMarkOverride: true', async () => {
    mocks.getAuthUser.mockResolvedValueOnce({
      userId: 'tutor-clerk',
      role: 'TUTOR',
      user: { id: 'tutor-db', institutionId: 'inst-1' },
    });

    const req = new NextRequest('http://localhost/api/admin/assessments', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Quiz',
        type: 'QUIZ',
        mode: 'NATIVE',
        courseId: 'course-1',
        passingScore: 40,
        passMarkOverride: true,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(mocks.assessmentCreate).not.toHaveBeenCalled();
  });
});
