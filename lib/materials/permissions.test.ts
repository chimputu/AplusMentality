import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  courseFindUnique: vi.fn(),
  enrollmentFindUnique: vi.fn(),
  tutorFindFirst: vi.fn(),
  userFindMany: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    course: { findUnique: mocks.courseFindUnique },
    enrollment: { findUnique: mocks.enrollmentFindUnique },
    tutor: { findFirst: mocks.tutorFindFirst },
    user: { findMany: mocks.userFindMany },
  },
}));

import { authorizeMaterialUpload } from './permissions';

type Actor = Parameters<typeof authorizeMaterialUpload>[0];

function makeActor(role: string, institutionId: string | null = 'institution-a'): Actor {
  return { id: 'database-user-id', clerkId: 'clerk-user-id', role, institutionId } as Actor;
}

describe('authorizeMaterialUpload', () => {
  beforeEach(() => {
    mocks.courseFindUnique.mockReset().mockResolvedValue({
      createdBy: 'clerk-user-id',
      tutorId: null,
      programmeId: 'programme-a',
      programme: { institutionId: 'institution-a' },
    });
    mocks.enrollmentFindUnique.mockReset().mockResolvedValue({ id: 'enrollment-id' });
    mocks.tutorFindFirst.mockReset().mockResolvedValue({ id: 'tutor-id', primaryCourses: [{ id: 'course-a' }], specialties: [] });
    mocks.userFindMany.mockReset().mockResolvedValue([{ clerkId: 'student-a' }]);
  });

  it('fails closed for institution admins without an institution', async () => {
    const result = await authorizeMaterialUpload(makeActor('ADMIN', null), {
      visibility: 'INSTITUTION',
      type: 'DOCUMENT',
    });

    expect(result.allowed).toBe(false);
    expect(mocks.courseFindUnique).not.toHaveBeenCalled();
  });

  it('uses the Clerk ID for course enrollment and denies a student from another institution', async () => {
    const student = makeActor('STUDENT');
    const denied = await authorizeMaterialUpload(student, {
      courseId: 'course-a',
      visibility: 'COURSE',
      type: 'NOTES',
    });
    expect(denied).toEqual({ allowed: true, institutionId: 'institution-a', programmeId: 'programme-a' });
    expect(mocks.enrollmentFindUnique).toHaveBeenCalledWith({
      where: { courseId_userId: { courseId: 'course-a', userId: 'clerk-user-id' } },
      select: { id: true },
    });

    mocks.courseFindUnique.mockResolvedValueOnce({ programmeId: 'programme-b', programme: { institutionId: 'institution-b' } });
    const crossTenant = await authorizeMaterialUpload(student, {
      courseId: 'course-b',
      visibility: 'COURSE',
      type: 'NOTES',
    });
    expect(crossTenant.allowed).toBe(false);
    expect(mocks.enrollmentFindUnique).toHaveBeenCalledOnce();
  });

  it('requires selected recipients to be enrolled in the same institution and course', async () => {
    const lecturer = makeActor('LECTURER');
    const result = await authorizeMaterialUpload(lecturer, {
      courseId: 'course-a',
      selectedStudentIds: ['student-a'],
      visibility: 'SELECTED_STUDENTS',
      type: 'DOCUMENT',
    });

    expect(result.allowed).toBe(true);
    expect(mocks.userFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        institutionId: 'institution-a',
        role: 'STUDENT',
        enrollments: { some: { courseId: 'course-a' } },
      }),
    }));
  });
});