import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  clerkAuth: vi.fn(),
  getAuthUser: vi.fn(),
  userCount: vi.fn(),
  userGroupBy: vi.fn(),
  userFindMany: vi.fn(),
  universityCount: vi.fn(),
  courseCount: vi.fn(),
  courseFindMany: vi.fn(),
  enrollmentCount: vi.fn(),
  enrollmentGroupBy: vi.fn(),
  enrollmentFindMany: vi.fn(),
  assessmentCount: vi.fn(),
  assessmentAttemptFindMany: vi.fn(),
  tutorRequestFindMany: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.clerkAuth }));
vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      count: mocks.userCount,
      groupBy: mocks.userGroupBy,
      findMany: mocks.userFindMany,
    },
    university: { count: mocks.universityCount },
    course: { count: mocks.courseCount, findMany: mocks.courseFindMany },
    enrollment: {
      count: mocks.enrollmentCount,
      groupBy: mocks.enrollmentGroupBy,
      findMany: mocks.enrollmentFindMany,
    },
    assessment: { count: mocks.assessmentCount },
    assessmentAttempt: { findMany: mocks.assessmentAttemptFindMany },
    tutorRequest: { findMany: mocks.tutorRequestFindMany },
  },
}));

import { GET } from './route';

describe('GET /api/analytics (C1 security regression)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userCount.mockResolvedValue(5);
    mocks.userGroupBy.mockResolvedValue([]);
    mocks.userFindMany.mockResolvedValue([]);
    mocks.universityCount.mockResolvedValue(1);
    mocks.courseCount.mockResolvedValue(2);
    mocks.courseFindMany.mockResolvedValue([]);
    mocks.enrollmentCount.mockResolvedValue(10);
    mocks.enrollmentGroupBy.mockResolvedValue([]);
    mocks.enrollmentFindMany.mockResolvedValue([{ userId: 'u1' }, { userId: 'u2' }]);
    mocks.assessmentCount.mockResolvedValue(3);
    mocks.assessmentAttemptFindMany.mockResolvedValue([{ userId: 'u1' }]);
    mocks.tutorRequestFindMany.mockResolvedValue([{ studentId: 'u1' }]);
  });

  it('returns 401 for unauthenticated callers', async () => {
    mocks.getAuthUser.mockResolvedValue(null);
    mocks.clerkAuth.mockResolvedValue({ userId: null });

    const res = await GET();
    expect(res.status).toBe(401);
    expect(mocks.userCount).not.toHaveBeenCalled();
  });

  it('returns 403 for authenticated non-admin users', async () => {
    mocks.getAuthUser.mockResolvedValue(null);
    mocks.clerkAuth.mockResolvedValue({ userId: 'clerk-student-1' });

    const res = await GET();
    expect(res.status).toBe(403);
    expect(mocks.userCount).not.toHaveBeenCalled();
  });

  it('fails closed with 403 when ADMIN has null institutionId', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-admin-1',
      role: 'ADMIN',
      user: { id: 'u1', institutionId: null },
    });

    const res = await GET();
    expect(res.status).toBe(403);
    expect(mocks.userCount).not.toHaveBeenCalled();
  });

  it('scopes all queries to the ADMIN institutionId', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-admin-1',
      role: 'ADMIN',
      user: { id: 'u1', institutionId: 'inst-unza' },
    });

    const res = await GET();
    expect(res.status).toBe(200);
    expect(mocks.userCount).toHaveBeenCalledWith({ where: { institutionId: 'inst-unza' } });
    expect(mocks.universityCount).toHaveBeenCalledWith({ where: { id: 'inst-unza', isActive: true } });
    expect(mocks.courseCount).toHaveBeenCalledWith({ where: { programme: { institutionId: 'inst-unza' } } });
    expect(mocks.enrollmentCount).toHaveBeenCalledWith({ where: { course: { programme: { institutionId: 'inst-unza' } } } });
    expect(mocks.assessmentCount).toHaveBeenCalledWith({ where: { course: { programme: { institutionId: 'inst-unza' } } } });
    expect(mocks.userFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { institutionId: 'inst-unza' },
    }));
  });

  it('allows global analytics for SUPER_ADMIN', async () => {
    mocks.getAuthUser.mockResolvedValue({
      userId: 'clerk-super-1',
      role: 'SUPER_ADMIN',
      user: { id: 'u-super', institutionId: null },
    });

    const res = await GET();
    expect(res.status).toBe(200);
    expect(mocks.userCount).toHaveBeenCalledWith({ where: {} });
    expect(mocks.universityCount).toHaveBeenCalledWith({ where: { isActive: true } });
  });
});
