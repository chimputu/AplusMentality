import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  checkCourseManageAccess: vi.fn(),
  userFindMany: vi.fn(),
  enrollmentUpsert: vi.fn(),
  transaction: vi.fn(),
  recordActivityLog: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/auth/course-access', () => ({ checkCourseManageAccess: mocks.checkCourseManageAccess }));
vi.mock('@/lib/audit-logger', () => ({ recordActivityLog: mocks.recordActivityLog }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findMany: mocks.userFindMany },
    enrollment: { upsert: mocks.enrollmentUpsert },
    $transaction: mocks.transaction,
  },
}));

import { POST } from './route';

describe('POST /api/admin/enrollments', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      userId: 'admin-clerk',
      role: 'ADMIN',
      user: { id: 'admin-db', institutionId: 'inst-1' },
    });
    mocks.checkCourseManageAccess.mockReset().mockResolvedValue({
      allowed: true,
      courseId: 'course-1',
      institutionId: 'inst-1',
    });
    mocks.userFindMany.mockReset().mockResolvedValue([{ clerkId: 'student-in-inst' }]);
    mocks.enrollmentUpsert.mockReset().mockImplementation((args) => args);
    mocks.transaction.mockReset().mockImplementation(async (ops) => ops);
    mocks.recordActivityLog.mockReset();
  });

  it('enrols same-institution students as CARRIED and skips foreign users', async () => {
    const req = new NextRequest('http://localhost/api/admin/enrollments', {
      method: 'POST',
      body: JSON.stringify({
        courseId: 'course-1',
        userIds: ['student-in-inst', 'foreign-student'],
        status: 'CARRIED',
        notes: 'Failed 2025 semester',
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body).toEqual({
      enrolledCount: 1,
      skipped: ['foreign-student'],
      status: 'CARRIED',
    });
    expect(mocks.enrollmentUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        courseId: 'course-1',
        userId: 'student-in-inst',
        status: 'CARRIED',
        source: 'ADMIN_CARRIED',
        enrolledBy: 'admin-db',
      }),
    }));
  });
});
