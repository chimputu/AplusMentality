import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  listVisibleMaterials: vi.fn(),
  courseFindMany: vi.fn(),
  pastPaperFindMany: vi.fn(),
  lectureSlideFindMany: vi.fn(),
  videoFindMany: vi.fn(),
  announcementFindMany: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/materials/catalog', () => ({ listVisibleMaterials: mocks.listVisibleMaterials }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    course: { findMany: mocks.courseFindMany },
    pastPaper: { findMany: mocks.pastPaperFindMany },
    lectureSlide: { findMany: mocks.lectureSlideFindMany },
    video: { findMany: mocks.videoFindMany },
    announcement: { findMany: mocks.announcementFindMany },
  },
}));

import { GET } from './route';

describe('legacy search compatibility for learning materials', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      role: 'STUDENT',
      user: { id: 'db-user', clerkId: 'clerk-student', role: 'STUDENT', institutionId: 'institution-a' },
    });
    mocks.listVisibleMaterials.mockReset().mockResolvedValue({
      items: [{ id: 'material-a', title: 'Cell biology notes', type: 'NOTES', file: null }],
      page: 1,
      limit: 10,
    });
    for (const mock of [mocks.courseFindMany, mocks.pastPaperFindMany, mocks.lectureSlideFindMany, mocks.videoFindMany, mocks.announcementFindMany]) {
      mock.mockReset().mockResolvedValue([]);
    }
  });

  it('includes unified materials via the visibility-filtered catalog and disables caching', async () => {
    const response = await GET(new NextRequest('https://example.test/api/search?q=cell'));
    const body = await response.json();

    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(body.results).toContainEqual(expect.objectContaining({ type: 'material', id: 'material-a', title: 'Cell biology notes' }));
    expect(mocks.listVisibleMaterials).toHaveBeenCalledWith(
      expect.objectContaining({ clerkId: 'clerk-student', institutionId: 'institution-a' }),
      expect.objectContaining({ q: 'cell', page: 1, limit: 10 }),
    );
  });
});