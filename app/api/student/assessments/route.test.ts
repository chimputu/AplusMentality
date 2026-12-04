import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  userFindUnique: vi.fn(),
  courseFindMany: vi.fn(),
  assessmentFindMany: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    course: { findMany: mocks.courseFindMany },
    assessment: { findMany: mocks.assessmentFindMany },
  },
}));

import { GET } from './route';

describe('GET /api/student/assessments', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({ userId: 'clerk-student-id' });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'database-student-id',
      clerkId: 'clerk-student-id',
      programmeId: 'programme-id',
      year: 1,
      period: 'semester-1',
    });
    mocks.courseFindMany.mockReset().mockResolvedValue([{ id: 'course-id' }]);
    mocks.assessmentFindMany.mockReset().mockResolvedValue([]);
  });

  it('filters a student’s attempt history by Clerk ID', async () => {
    const response = await GET(new NextRequest('http://localhost/api/student/assessments'));

    expect(response.status).toBe(200);
    expect(mocks.assessmentFindMany).toHaveBeenCalledWith(expect.objectContaining({
      include: expect.objectContaining({
        attempts: expect.objectContaining({ where: { userId: 'clerk-student-id' } }),
      }),
    }));
  });
});