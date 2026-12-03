import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  requireAuth: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  getAuthUser: mocks.getAuthUser,
  requireAuth: mocks.requireAuth,
}));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    assignment: {
      findUnique: mocks.findUnique,
      update: mocks.update,
      delete: mocks.delete,
    },
  },
}));

import { DELETE, GET, PUT } from './route';

const adminA = {
  userId: 'clerk-admin-a',
  role: 'ADMIN',
  user: { role: 'ADMIN', institutionId: 'institution-a' },
};

const assignmentB = {
  id: 'assignment-b',
  courseId: 'course-b',
  course: {
    year: 1,
    period: 'semester-1',
    programme: { institutionId: 'institution-b' },
  },
};

const studentB = {
  userId: 'clerk-student-b',
  role: 'STUDENT',
  user: {
    id: 'user-b',
    clerkId: 'clerk-student-b',
    role: 'STUDENT',
    institutionId: 'institution-b',
    year: 1,
    period: 'semester-1',
  },
};

const params = { params: Promise.resolve({ id: 'assignment-b' }) };

describe('assignment tenant authorization', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue(adminA);
    mocks.requireAuth.mockReset().mockResolvedValue(adminA);
    mocks.findUnique.mockReset().mockResolvedValue(assignmentB);
    mocks.update.mockReset().mockResolvedValue({ id: 'assignment-b' });
    mocks.delete.mockReset().mockResolvedValue({ id: 'assignment-b' });
  });

  it('denies cross-institution assignment updates', async () => {
    const request = new NextRequest('http://localhost/api/assignments/assignment-b', {
      method: 'PUT',
      body: JSON.stringify({ title: 'Changed title' }),
      headers: { 'Content-Type': 'application/json' },
    });

    const response = await PUT(request, params);

    expect(response.status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('denies cross-institution assignment deletion', async () => {
    const response = await DELETE(
      new NextRequest('http://localhost/api/assignments/assignment-b', { method: 'DELETE' }),
      params,
    );

    expect(response.status).toBe(403);
    expect(mocks.delete).not.toHaveBeenCalled();
  });

  it('does not pass client-controlled ownership fields to Prisma', async () => {
    mocks.findUnique.mockResolvedValue({
      ...assignmentB,
      course: { ...assignmentB.course, programme: { institutionId: 'institution-a' } },
    });

    const request = new NextRequest('http://localhost/api/assignments/assignment-b', {
      method: 'PUT',
      body: JSON.stringify({ title: 'Changed title', createdBy: 'attacker' }),
      headers: { 'Content-Type': 'application/json' },
    });

    const response = await PUT(request, params);

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('limits student detail responses to the student submission', async () => {
    mocks.getAuthUser.mockResolvedValue(studentB);
    mocks.findUnique.mockResolvedValue({
      ...assignmentB,
      isPublished: true,
      isPreview: false,
      submissions: [],
    });

    const response = await GET(
      new NextRequest('http://localhost/api/assignments/assignment-b'),
      params,
    );

    expect(response.status).toBe(200);
    expect(mocks.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      include: expect.objectContaining({
        submissions: expect.objectContaining({
          where: { userId: 'clerk-student-b' },
        }),
      }),
    }));
  });
});