import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  findMany: vi.fn(),
  findUnique: vi.fn(),
  courseFindUnique: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    assignment: {
      findMany: mocks.findMany,
      findUnique: mocks.findUnique,
      updateMany: mocks.updateMany,
      deleteMany: mocks.deleteMany,
    },
    course: { findUnique: mocks.courseFindUnique },
  },
}));

import { DELETE, GET, PUT } from './route';

describe('assignment access controls', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      userId: 'clerk-student-a',
      role: 'STUDENT',
      user: {
        id: 'user-a',
        clerkId: 'clerk-student-a',
        role: 'STUDENT',
        institutionId: 'institution-a',
        year: 1,
        period: 'semester-1',
      },
    });
    mocks.findMany.mockReset().mockResolvedValue([]);
    mocks.findUnique.mockReset().mockResolvedValue({
      id: 'assignment-b',
      course: {
        id: 'course-b',
        year: 1,
        period: 'semester-1',
        tutorId: null,
        createdBy: 'creator-b',
        programme: { institutionId: 'institution-b' },
      },
    });
    mocks.courseFindUnique.mockReset();
    mocks.updateMany.mockReset();
    mocks.deleteMany.mockReset();
  });

  it('only lists published or preview assignments and the caller’s submissions', async () => {
    const response = await GET(new NextRequest('http://localhost/api/assignments'));

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        AND: expect.arrayContaining([
          { OR: [{ isPublished: true }, { isPreview: true }] },
          expect.objectContaining({
            course: expect.objectContaining({
              programme: { institutionId: 'institution-a' },
            }),
          }),
        ]),
      }),
      include: expect.objectContaining({
        submissions: { where: { userId: 'clerk-student-a' } },
      }),
    }));
  });

  it('denies cross-institution assignment updates', async () => {
    mocks.getAuthUser.mockResolvedValue({
      role: 'ADMIN',
      user: { role: 'ADMIN', institutionId: 'institution-a' },
    });

    const response = await PUT(new NextRequest('http://localhost/api/assignments', {
      method: 'PUT',
      body: JSON.stringify({ id: 'assignment-b', title: 'Changed title' }),
      headers: { 'Content-Type': 'application/json' },
    }));

    expect(response.status).toBe(403);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it('denies cross-institution assignment deletion', async () => {
    mocks.getAuthUser.mockResolvedValue({
      role: 'ADMIN',
      user: { role: 'ADMIN', institutionId: 'institution-a' },
    });

    const response = await DELETE(
      new NextRequest('http://localhost/api/assignments?id=assignment-b', { method: 'DELETE' }),
    );

    expect(response.status).toBe(403);
    expect(mocks.deleteMany).not.toHaveBeenCalled();
  });
});