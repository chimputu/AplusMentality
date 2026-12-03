import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: { tutorRequest: { findMany: mocks.findMany } },
}));

import { GET } from './route';

describe('GET /api/admin/tutor-requests authorization', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset();
    mocks.findMany.mockReset().mockResolvedValue([]);
  });

  it('denies callers who are not admins before querying requests', async () => {
    mocks.getAuthUser.mockResolvedValue(null);

    const response = await GET(new NextRequest('http://localhost/api/admin/tutor-requests'));

    expect(response.status).toBe(401);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it('scopes institution admins to tutors in their institution', async () => {
    mocks.getAuthUser.mockResolvedValue({
      role: 'ADMIN',
      user: { institutionId: 'university-a' },
    });

    const response = await GET(new NextRequest('http://localhost/api/admin/tutor-requests'));

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        tutor: { is: { institutionId: 'university-a' } },
      }),
      select: expect.objectContaining({
        id: true,
        studentEmail: true,
        message: true,
      }),
    }));
  });

  it('keeps global request visibility for super admins', async () => {
    mocks.getAuthUser.mockResolvedValue({
      role: 'SUPER_ADMIN',
      user: { institutionId: null },
    });

    const response = await GET(new NextRequest('http://localhost/api/admin/tutor-requests'));

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.not.objectContaining({ tutor: expect.anything() }),
    }));
  });
});