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
});
