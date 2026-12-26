import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  userFindMany: vi.fn(),
  courseFindMany: vi.fn(),
  userUpdateMany: vi.fn(),
  enrollmentUpsert: vi.fn(),
  transaction: vi.fn(),
  autoEnrollStudentInCurrentCourses: vi.fn(),
  recordActivityLog: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/auth/enrollment', () => ({
  autoEnrollStudentInCurrentCourses: mocks.autoEnrollStudentInCurrentCourses,
}));
vi.mock('@/lib/audit-logger', () => ({ recordActivityLog: mocks.recordActivityLog }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findMany: mocks.userFindMany, updateMany: mocks.userUpdateMany },
    course: { findMany: mocks.courseFindMany },
    enrollment: { upsert: mocks.enrollmentUpsert },
    $transaction: mocks.transaction,
  },
}));

import { POST } from './route';

describe('POST /api/admin/students/promote', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      userId: 'admin-clerk',
      role: 'ADMIN',
      user: { id: 'admin-db', institutionId: 'inst-1' },
    });
    mocks.userFindMany.mockReset().mockResolvedValue([
      {
        id: 'db-s1',
        clerkId: 'clerk-s1',
        name: 'Alice',
        email: 'alice@unza.zm',
        institutionId: 'inst-1',
        programmeId: 'prog-1',
        year: 1,
        period: '2',
      },
    ]);
    mocks.courseFindMany.mockReset().mockImplementation(async ({ where }) => {
      if (where?.id?.in) {
        return [{ id: 'course-fail', code: 'MAT101', title: 'Calculus I' }];
      }
      return [{ id: 'course-y2', code: 'MAT201', title: 'Calculus II' }];
    });
    mocks.userUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.enrollmentUpsert.mockReset().mockResolvedValue({});
    mocks.transaction.mockReset().mockImplementation(async (cb) =>
      cb({
        user: { updateMany: mocks.userUpdateMany },
        enrollment: { upsert: mocks.enrollmentUpsert },
      }),
    );
    mocks.autoEnrollStudentInCurrentCourses.mockReset().mockResolvedValue(1);
    mocks.recordActivityLog.mockReset();
  });

  it('returns a dry-run preview without modifying the database', async () => {
    const req = new NextRequest('http://localhost/api/admin/students/promote', {
      method: 'POST',
      body: JSON.stringify({
        userIds: ['clerk-s1', 'clerk-foreign'],
        targetYear: 2,
        targetPeriod: '1',
        carriedCourseIds: ['course-fail'],
        dryRun: true,
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.dryRun).toBe(true);
    expect(body.studentCount).toBe(1);
    expect(body.skipped).toEqual(['clerk-foreign']);
    expect(body.carriedCourses).toEqual([{ id: 'course-fail', code: 'MAT101', title: 'Calculus I' }]);
    expect(body.students[0].newCoursesCount).toBe(1);
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.autoEnrollStudentInCurrentCourses).not.toHaveBeenCalled();
  });

  it('promotes students, marks failed courses CARRIED, auto-enrols, and writes an audit log', async () => {
    const req = new NextRequest('http://localhost/api/admin/students/promote', {
      method: 'POST',
      body: JSON.stringify({
        userIds: ['clerk-s1'],
        targetYear: 2,
        targetPeriod: '1',
        carriedCourseIds: ['course-fail'],
        dryRun: false,
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.dryRun).toBe(false);
    expect(body.promotedCount).toBe(1);
    expect(body.autoEnrolledTotal).toBe(1);
    expect(mocks.userUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { year: 2, period: '1' },
    }));
    expect(mocks.enrollmentUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        courseId: 'course-fail',
        userId: 'clerk-s1',
        status: 'CARRIED',
        source: 'ADMIN_CARRIED',
      }),
    }));
    expect(mocks.autoEnrollStudentInCurrentCourses).toHaveBeenCalledWith({
      clerkId: 'clerk-s1',
      institutionId: 'inst-1',
      programmeId: 'prog-1',
      year: 2,
      period: '1',
    });
    expect(mocks.recordActivityLog).toHaveBeenCalledTimes(1);
  });
});
