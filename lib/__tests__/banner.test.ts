import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findManyMock, findFirstMock, createMock, userFindUniqueMock, authMock } = vi.hoisted(() => ({
  findManyMock: vi.fn(),
  findFirstMock: vi.fn(),
  createMock: vi.fn(),
  userFindUniqueMock: vi.fn(),
  authMock: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({
  auth: authMock,
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: userFindUniqueMock,
    },
    banner: {
      findMany: findManyMock,
      findFirst: findFirstMock,
      create: createMock,
    },
  },
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));

import { createBanner, getActiveBanners, getActiveGlobalAnnouncement } from '../actions/banner';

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

describe('createBanner validation', () => {
  beforeEach(() => {
    authMock.mockResolvedValue({ userId: 'clerk_super' });
    userFindUniqueMock.mockResolvedValue({
      id: 'user_super',
      clerkId: 'clerk_super',
      role: 'SUPER_ADMIN',
      institutionId: null,
      clerkOrgRole: null,
      year: null,
      period: null,
    });
    createMock.mockReset();
  });

  it('rejects endsAt earlier than startsAt', async () => {
    const result = await createBanner({
      title: 'Holiday Promo',
      message: 'Valid message text',
      variant: 'PROMO',
      placement: 'HOMEPAGE',
      scope: 'GLOBAL',
      startsAt: '2026-12-25T10:00:00.000Z',
      endsAt: '2026-12-24T10:00:00.000Z',
      institutionIds: [],
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/end date/i);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('rejects unsafe imageUrl schemes', async () => {
    const result = await createBanner({
      title: 'Holiday Promo',
      message: 'Valid message text',
      imageUrl: 'javascript:alert(1)',
      variant: 'PROMO',
      placement: 'HOMEPAGE',
      scope: 'GLOBAL',
      startsAt: '2026-12-24T10:00:00.000Z',
      endsAt: '2026-12-31T10:00:00.000Z',
      institutionIds: [],
    });

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/image url/i);
    expect(createMock).not.toHaveBeenCalled();
  });
});
