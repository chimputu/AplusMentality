import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  userFindUnique: vi.fn(),
  enrollmentFindMany: vi.fn(),
  assessmentFindMany: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    enrollment: { findMany: mocks.enrollmentFindMany },
    assessment: { findMany: mocks.assessmentFindMany },
  },
}));

import { GET } from './route';

describe('GET /api/student/assessments (enrollment-based)', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({ userId: 'clerk-student-id' });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'database-student-id',
      clerkId: 'clerk-student-id',
      institutionId: 'inst-1',
    });
    mocks.enrollmentFindMany.mockReset().mockResolvedValue([
      { courseId: 'course-active', status: 'ACTIVE' },
      { courseId: 'course-carried', status: 'CARRIED' },
    ]);
    mocks.assessmentFindMany.mockReset().mockResolvedValue([]);
  });

  it('queries assessments from ACTIVE and CARRIED enrollments scoped to the student institution', async () => {
    const response = await GET(new NextRequest('http://localhost/api/student/assessments'));

    expect(response.status).toBe(200);
    expect(mocks.enrollmentFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        userId: 'clerk-student-id',
        status: { in: ['ACTIVE', 'CARRIED'] },
        course: {
          isPublished: true,
          programme: { institutionId: 'inst-1' },
        },
      },
    }));
    expect(mocks.assessmentFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        courseId: { in: ['course-active', 'course-carried'] },
        isPublished: true,
      },
      include: expect.objectContaining({
        attempts: expect.objectContaining({ where: { userId: 'clerk-student-id' } }),
      }),
    }));
  });

  it('fails closed with empty list when student has no institutionId', async () => {
    mocks.userFindUnique.mockResolvedValueOnce({
      id: 'database-student-id',
      clerkId: 'clerk-student-id',
      institutionId: null,
    });

    const response = await GET(new NextRequest('http://localhost/api/student/assessments'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual([]);
    expect(mocks.enrollmentFindMany).not.toHaveBeenCalled();
  });

  it('attaches enrollmentStatus and activeRetakeWindow to matching assessments', async () => {
    const now = Date.now();
    mocks.assessmentFindMany.mockResolvedValueOnce([
      {
        id: 'a-carried',
        courseId: 'course-carried',
        title: 'Carried Course Exam',
        retakeWindows: [
          {
            id: 'rw-1',
            title: 'Carried Retake',
            openAt: new Date(now - 60_000),
            closeAt: new Date(now + 3_600_000),
            extraAttempts: 1,
            studentIds: [],
            appliesToCarried: true,
          },
        ],
        attempts: [],
        _count: { questions: 10, attempts: 0 },
      },
    ]);

    const response = await GET(new NextRequest('http://localhost/api/student/assessments'));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body[0].enrollmentStatus).toBe('CARRIED');
    expect(body[0].activeRetakeWindow?.id).toBe('rw-1');
  });
});