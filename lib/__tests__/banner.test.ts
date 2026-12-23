import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findManyMock, findFirstMock } = vi.hoisted(() => ({
  findManyMock: vi.fn(),
  findFirstMock: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    banner: {
      findMany: findManyMock,
      findFirst: findFirstMock,
    },
  },
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));

import { getActiveBanners, getActiveGlobalAnnouncement } from '../actions/banner';

describe('banner active date filtering (endsAt OR regression)', () => {
  beforeEach(() => {
    findManyMock.mockReset();
    findFirstMock.mockReset();
  });

  it('getActiveBanners uses Prisma OR instead of invalid endsAt.or', async () => {
    findManyMock.mockResolvedValueOnce([]);
    await getActiveBanners('HOMEPAGE', null);

    expect(findManyMock).toHaveBeenCalledTimes(1);
    const where = findManyMock.mock.calls[0][0].where;
    expect(JSON.stringify(where)).not.toContain('"or"');
    expect(where.AND).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          OR: [
            { endsAt: null },
            { endsAt: { gte: expect.any(Date) } },
          ],
        }),
      ])
    );
  });

  it('getActiveGlobalAnnouncement uses Prisma AND/OR instead of invalid endsAt.or', async () => {
    findFirstMock.mockResolvedValueOnce(null);
    await getActiveGlobalAnnouncement();

    expect(findFirstMock).toHaveBeenCalledTimes(1);
    const where = findFirstMock.mock.calls[0][0].where;
    expect(JSON.stringify(where)).not.toContain('"or"');
    expect(where.AND).toEqual(
      expect.arrayContaining([
        {
          OR: [
            { endsAt: null },
            { endsAt: { gte: expect.any(Date) } },
          ],
        },
        {
          OR: [
            { placement: 'DASHBOARD' },
            { placement: 'BOTH' },
          ],
        },
      ])
    );
  });

  it('unauthenticated HOMEPAGE only queries GLOBAL banners', async () => {
    findManyMock.mockResolvedValueOnce([]);
    await getActiveBanners('HOMEPAGE', null);

    const where = findManyMock.mock.calls[0][0].where;
    expect(where.AND).toEqual(expect.arrayContaining([{ scope: 'GLOBAL' }]));
  });

  it('authenticated DASHBOARD queries GLOBAL, ALL, and matching SPECIFIC banners', async () => {
    findManyMock.mockResolvedValueOnce([]);
    await getActiveBanners('DASHBOARD', 'inst_mu');

    const where = findManyMock.mock.calls[0][0].where;
    expect(where.AND).toEqual(
      expect.arrayContaining([
        {
          OR: [
            { scope: 'GLOBAL' },
            { scope: 'ALL' },
            { scope: 'SPECIFIC', targets: { some: { institutionId: 'inst_mu' } } },
            { scope: 'SPECIFIC', institutionId: 'inst_mu' },
          ],
        },
      ])
    );
  });

  it('getActiveGlobalAnnouncement(institutionId) includes institution-specific banners', async () => {
    findFirstMock.mockResolvedValueOnce(null);
    await getActiveGlobalAnnouncement('inst_cbu');

    const where = findFirstMock.mock.calls[0][0].where;
    expect(where.AND).toEqual(
      expect.arrayContaining([
        {
          OR: [
            { scope: 'GLOBAL' },
            { scope: 'ALL' },
            { scope: 'SPECIFIC', targets: { some: { institutionId: 'inst_cbu' } } },
            { scope: 'SPECIFIC', institutionId: 'inst_cbu' },
          ],
        },
      ])
    );
  });
});
