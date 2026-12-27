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
      {
        id: 'db-s2',
        clerkId: 'clerk-s2',
        name: 'Bob',
        email: 'bob@unza.zm',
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
    mocks.userUpdateMany.mockReset().mockResolvedValue({ count: 2 });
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

  it('returns a dry-run preview with carried courses per student without modifying the database', async () => {
    const req = new NextRequest('http://localhost/api/admin/students/promote', {
      method: 'POST',
      body: JSON.stringify({
        userIds: ['clerk-s1', 'clerk-s2', 'clerk-foreign'],
        targetYear: 2,
        targetPeriod: '1',
        carriedCoursesByStudent: {
          'clerk-s1': ['course-fail'],
        },
        dryRun: true,
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.dryRun).toBe(true);
    expect(body.studentCount).toBe(2);
    expect(body.skipped).toEqual(['clerk-foreign']);

    const alice = body.students.find((s: { clerkId: string }) => s.clerkId === 'clerk-s1');
    const bob = body.students.find((s: { clerkId: string }) => s.clerkId === 'clerk-s2');
    expect(alice.carriedCourses).toEqual([{ id: 'course-fail', code: 'MAT101', title: 'Calculus I' }]);
    expect(bob.carriedCourses).toEqual([]);
    expect(alice.newCoursesCount).toBe(1);
    expect(bob.newCoursesCount).toBe(1);
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.autoEnrollStudentInCurrentCourses).not.toHaveBeenCalled();
  });

  it('promotes students atomically, marking carried courses only for the specified student and passing tx to auto-enrol', async () => {
    const txObj = {
      user: { updateMany: mocks.userUpdateMany },
      enrollment: { upsert: mocks.enrollmentUpsert },
    };
    mocks.transaction.mockImplementationOnce(async (cb) => cb(txObj));

    const req = new NextRequest('http://localhost/api/admin/students/promote', {
      method: 'POST',
      body: JSON.stringify({
        userIds: ['clerk-s1', 'clerk-s2'],
        targetYear: 2,
        targetPeriod: '1',
        carriedCoursesByStudent: {
          'clerk-s1': ['course-fail'],
        },
        dryRun: false,
      }),
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.dryRun).toBe(false);
    expect(body.promotedCount).toBe(2);
    expect(body.carriedCoursesCount).toBe(1);
    expect(body.autoEnrolledTotal).toBe(2);

    expect(mocks.userUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { year: 2, period: '1' },
    }));

    // Only Alice gets MAT101 marked CARRIED — Bob does not
    expect(mocks.enrollmentUpsert).toHaveBeenCalledTimes(1);
    expect(mocks.enrollmentUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        courseId: 'course-fail',
        userId: 'clerk-s1',
        status: 'CARRIED',
        source: 'ADMIN_CARRIED',
      }),
    }));

    // Auto-enrol runs inside the transaction with txObj
    expect(mocks.autoEnrollStudentInCurrentCourses).toHaveBeenCalledTimes(2);
    expect(mocks.autoEnrollStudentInCurrentCourses).toHaveBeenNthCalledWith(
      1,
      {
        clerkId: 'clerk-s1',
        institutionId: 'inst-1',
        programmeId: 'prog-1',
        year: 2,
        period: '1',
      },
      txObj,
    );
    expect(mocks.autoEnrollStudentInCurrentCourses).toHaveBeenNthCalledWith(
      2,
      {
        clerkId: 'clerk-s2',
        institutionId: 'inst-1',
        programmeId: 'prog-1',
        year: 2,
        period: '1',
      },
      txObj,
    );
    expect(mocks.recordActivityLog).toHaveBeenCalledTimes(1);
  });

  it('aborts the transaction (and skips audit log) when auto-enrolment fails', async () => {
    mocks.autoEnrollStudentInCurrentCourses.mockRejectedValueOnce(new Error('DB failure during auto-enrol'));

    const req = new NextRequest('http://localhost/api/admin/students/promote', {
      method: 'POST',
      body: JSON.stringify({
        userIds: ['clerk-s1'],
        targetYear: 2,
        targetPeriod: '1',
        dryRun: false,
      }),
    });

    await expect(POST(req)).rejects.toThrow('DB failure during auto-enrol');
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.recordActivityLog).not.toHaveBeenCalled();
  });
});
