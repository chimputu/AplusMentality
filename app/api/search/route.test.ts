import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  courseFindMany: vi.fn(),
  pastPaperFindMany: vi.fn(),
  slideFindMany: vi.fn(),
  videoFindMany: vi.fn(),
  announcementFindMany: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    course: { findMany: mocks.courseFindMany },
    pastPaper: { findMany: mocks.pastPaperFindMany },
    lectureSlide: { findMany: mocks.slideFindMany },
    video: { findMany: mocks.videoFindMany },
    announcement: { findMany: mocks.announcementFindMany },
  },
}));

import { GET } from './route';

describe('GET /api/search tenant scope', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      role: 'STUDENT',
      user: { institutionId: 'institution-a' },
    });
    mocks.courseFindMany.mockReset().mockResolvedValue([]);
    mocks.pastPaperFindMany.mockReset().mockResolvedValue([]);
    mocks.slideFindMany.mockReset().mockResolvedValue([]);
    mocks.videoFindMany.mockReset().mockResolvedValue([]);
    mocks.announcementFindMany.mockReset().mockResolvedValue([]);
  });

  it('limits announcements to global and caller-institution records', async () => {
    const response = await GET(new NextRequest('http://localhost/api/search?q=physics'));

    expect(response.status).toBe(200);
    expect(mocks.announcementFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        OR: [{ institutionId: null }, { institutionId: 'institution-a' }],
        AND: [expect.objectContaining({ OR: expect.any(Array) })],
      }),
    }));
  });

  it('fails closed for users without an institution and preserves super-admin global search', async () => {
    mocks.getAuthUser.mockResolvedValueOnce({ role: 'STUDENT', user: { institutionId: null } });
    await GET(new NextRequest('http://localhost/api/search?q=physics'));
    expect(mocks.courseFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: { in: [] } }),
    }));
    expect(mocks.announcementFindMany).toHaveBeenLastCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        OR: [{ institutionId: null }],
        AND: [expect.objectContaining({ OR: expect.any(Array) })],
      }),
    }));

    mocks.getAuthUser.mockResolvedValueOnce({ role: 'SUPER_ADMIN', user: { institutionId: null } });
    await GET(new NextRequest('http://localhost/api/search?q=physics'));
    expect(mocks.announcementFindMany).toHaveBeenLastCalledWith(expect.objectContaining({
      where: expect.not.objectContaining({ OR: expect.anything() }),
    }));
  });
});