import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  listVisibleMaterials: vi.fn(),
  courseFindMany: vi.fn(),
  tutorFindMany: vi.fn(),
  universityFindMany: vi.fn(),
  programmeFindMany: vi.fn(),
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
    tutor: { findMany: mocks.tutorFindMany },
    university: { findMany: mocks.universityFindMany },
    programme: { findMany: mocks.programmeFindMany },
    pastPaper: { findMany: mocks.pastPaperFindMany },
    lectureSlide: { findMany: mocks.lectureSlideFindMany },
    video: { findMany: mocks.videoFindMany },
    announcement: { findMany: mocks.announcementFindMany },
  },
}));

import { GET } from './route';

describe('search API (public catalog + authenticated resources)', () => {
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
    for (const mock of [
      mocks.courseFindMany,
      mocks.tutorFindMany,
      mocks.universityFindMany,
      mocks.programmeFindMany,
      mocks.pastPaperFindMany,
      mocks.lectureSlideFindMany,
      mocks.videoFindMany,
      mocks.announcementFindMany,
    ]) {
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

  it('returns public courses, verified tutors, universities, and programmes for signed-out visitors without querying private tables', async () => {
    mocks.getAuthUser.mockResolvedValue(null);
    mocks.courseFindMany.mockResolvedValue([
      { id: 'course-1', title: 'Introduction to Physics', code: 'PHY102', description: 'Core physics' },
    ]);
    mocks.tutorFindMany.mockResolvedValue([
      {
        id: 'tutor-1',
        fullName: 'Chanda Mulenga',
        bio: 'Physics specialist',
        mode: 'online',
        institution: { name: 'University of Zambia', shortName: 'UNZA' },
        programme: { name: 'BSc Physics' },
      },
    ]);
    mocks.universityFindMany.mockResolvedValue([
      { id: 'uni-1', name: 'University of Zambia', shortName: 'UNZA', slug: 'unza', city: 'Lusaka', description: null },
    ]);
    mocks.programmeFindMany.mockResolvedValue([
      { id: 'prog-1', name: 'Bachelor of Science in Physics', shortName: 'BSc Physics', code: 'BSC-PHY', institution: { name: 'University of Zambia', slug: 'unza' } },
    ]);

    const response = await GET(new NextRequest('https://example.test/api/search?q=phy'));
    const body = await response.json();

    expect(body.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'course', id: 'course-1', title: 'Introduction to Physics' }),
        expect.objectContaining({ type: 'tutor', id: 'tutor-1', title: 'Chanda Mulenga', href: '/for-tutors' }),
        expect.objectContaining({ type: 'university', id: 'uni-1', href: '/universities/unza' }),
        expect.objectContaining({ type: 'programme', id: 'prog-1' }),
      ]),
    );

    // Private tenant-scoped tables must never be queried when signed out
    expect(mocks.pastPaperFindMany).not.toHaveBeenCalled();
    expect(mocks.lectureSlideFindMany).not.toHaveBeenCalled();
    expect(mocks.videoFindMany).not.toHaveBeenCalled();
    expect(mocks.announcementFindMany).not.toHaveBeenCalled();
    expect(mocks.listVisibleMaterials).not.toHaveBeenCalled();
  });
});