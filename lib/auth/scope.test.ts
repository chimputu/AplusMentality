import { describe, expect, it } from 'vitest';
import {
  buildCourseCatalogueScopeWhere,
  buildCourseResourceScopeWhere,
  buildCourseResourceScopeWhereFromUser,
  buildCourseScopeWhere,
  isResourceInFullScope,
  isResourceInFullScopeFromUser,
  isUserAuthorizedForCourse,
  type ScopeContext,
} from './scope';

const institutionACourse = {
  programme: { institutionId: 'institution-a' },
  year: 1,
  period: 'semester-1',
};

const institutionBAdmin = {
  role: 'ADMIN',
  institutionId: 'institution-b',
  year: null,
  period: null,
};

const adminScope: ScopeContext = {
  userId: 'admin-a',
  role: 'ADMIN',
  institutionId: 'institution-a',
  year: null,
  period: null,
  mode: 'ADMIN',
  readOnly: false,
};

describe('institution admin resource scope', () => {
  it('filters course queries to the admin institution', () => {
    expect(buildCourseScopeWhere(adminScope)).toEqual({
      programme: { institutionId: 'institution-a' },
    });
    expect(buildCourseResourceScopeWhere(adminScope)).toEqual({
      course: { programme: { institutionId: 'institution-a' } },
    });
  });

  it('allows institution admins to read only resources in their institution', () => {
    expect(isResourceInFullScope(adminScope, institutionACourse)).toBe(true);
    expect(isResourceInFullScope(adminScope, {
      programme: { institutionId: 'institution-b' },
      year: 1,
      period: 'semester-1',
    })).toBe(false);
    expect(isResourceInFullScopeFromUser(institutionBAdmin, institutionACourse)).toBe(false);
  });

  it('fails closed when an institution admin has no institution', () => {
    const unscopedAdmin: ScopeContext = { ...adminScope, institutionId: null };
    expect(buildCourseScopeWhere(unscopedAdmin)).toEqual({ id: { in: [] } });
    expect(buildCourseResourceScopeWhere(unscopedAdmin)).toEqual({
      course: { programme: { institutionId: { in: [] } } },
    });
    expect(buildCourseResourceScopeWhereFromUser({ role: 'ADMIN', institutionId: null })).toEqual({
      course: { programme: { institutionId: { in: [] } } },
    });
    expect(isResourceInFullScope(unscopedAdmin, institutionACourse)).toBe(false);
    expect(isResourceInFullScopeFromUser({ role: 'ADMIN', institutionId: null }, institutionACourse)).toBe(false);
  });

  it('keeps global access limited to super admins', async () => {
    const superAdminScope: ScopeContext = { ...adminScope, role: 'SUPER_ADMIN' };
    expect(buildCourseScopeWhere(superAdminScope)).toEqual({});
    expect(buildCourseResourceScopeWhereFromUser({ role: 'SUPER_ADMIN', institutionId: null })).toEqual({});
    expect(isResourceInFullScopeFromUser({ role: 'SUPER_ADMIN' }, institutionACourse)).toBe(true);
    expect(await isUserAuthorizedForCourse(institutionBAdmin, institutionACourse)).toBe(false);
    expect(await isUserAuthorizedForCourse({ role: 'SUPER_ADMIN' }, institutionACourse)).toBe(true);
  });
});

describe('student all-years resource scope', () => {
  const studentScope: ScopeContext = {
    userId: 'student-a',
    role: 'STUDENT',
    institutionId: 'institution-a',
    year: 2,
    period: 'semester-2',
    mode: 'OWN',
    readOnly: false,
  };

  it('scopes student queries to their institution without locking out other years or periods', () => {
    expect(buildCourseScopeWhere(studentScope)).toEqual({
      isPublished: true,
      programme: { institutionId: 'institution-a' },
      enrollments: {
        some: {
          userId: studentScope.userId,
          status: { in: ['ACTIVE', 'CARRIED'] },
        },
      },
    });
    expect(buildCourseResourceScopeWhere(studentScope)).toEqual({
      course: {
        programme: { institutionId: 'institution-a' },
        enrollments: {
          some: {
            userId: studentScope.userId,
            status: { in: ['ACTIVE', 'CARRIED'] },
          },
        },
      },
    });
    expect(buildCourseResourceScopeWhereFromUser({
      clerkId: 'clerk-student-a',
      role: 'STUDENT',
      institutionId: 'institution-a',
      year: 2,
      period: 'semester-2',
    })).toEqual({
      course: {
        programme: { institutionId: 'institution-a' },
        enrollments: {
          some: {
            userId: 'clerk-student-a',
            status: { in: ['ACTIVE', 'CARRIED'] },
          },
        },
      },
    });
  });

  it('allows promoted students to access previous and other years in their own institution, but blocks other institutions', () => {
    const year1Course = { programme: { institutionId: 'institution-a' }, year: 1, period: 'semester-1' };
    const year3Course = { programme: { institutionId: 'institution-a' }, year: 3, period: 'semester-1' };
    const otherInstitutionCourse = { programme: { institutionId: 'institution-b' }, year: 2, period: 'semester-2' };

    expect(isResourceInFullScope(studentScope, year1Course)).toBe(true);
    expect(isResourceInFullScope(studentScope, year3Course)).toBe(true);
    expect(isResourceInFullScope(studentScope, otherInstitutionCourse)).toBe(false);

    const studentUser = { role: 'STUDENT', institutionId: 'institution-a', year: 2, period: 'semester-2' };
    expect(isResourceInFullScopeFromUser(studentUser, year1Course)).toBe(true);
    expect(isResourceInFullScopeFromUser(studentUser, year3Course)).toBe(true);
    expect(isResourceInFullScopeFromUser(studentUser, otherInstitutionCourse)).toBe(false);
  });

  it('separates course catalogue browsing (institution + programme) from enrollment-gated content access', () => {
    const catalogueStudentScope: ScopeContext = {
      ...studentScope,
      clerkId: 'clerk-student-a',
      programmeId: 'prog-cs',
    };

    // Catalogue allows browsing published courses in own institution + programme without enrollment
    expect(buildCourseCatalogueScopeWhere(catalogueStudentScope)).toEqual({
      isPublished: true,
      programmeId: 'prog-cs',
      programme: { institutionId: 'institution-a' },
    });

    // Catalogue fails closed if programmeId or institutionId is missing
    expect(buildCourseCatalogueScopeWhere({ ...catalogueStudentScope, programmeId: null })).toEqual({
      id: { in: [] },
    });
    expect(buildCourseCatalogueScopeWhere({ ...catalogueStudentScope, institutionId: null })).toEqual({
      id: { in: [] },
    });

    // Admin and SUPER_ADMIN catalogue rules
    expect(buildCourseCatalogueScopeWhere(adminScope)).toEqual({
      programme: { institutionId: 'institution-a' },
    });
    expect(buildCourseCatalogueScopeWhere({ ...adminScope, role: 'SUPER_ADMIN' })).toEqual({});

    // Content access still requires ACTIVE or CARRIED enrollment using clerkId
    expect(buildCourseScopeWhere(catalogueStudentScope)).toEqual({
      isPublished: true,
      programme: { institutionId: 'institution-a' },
      enrollments: {
        some: {
          userId: 'clerk-student-a',
          status: { in: ['ACTIVE', 'CARRIED'] },
        },
      },
    });
    expect(buildCourseResourceScopeWhere(catalogueStudentScope)).toEqual({
      course: {
        programme: { institutionId: 'institution-a' },
        enrollments: {
          some: {
            userId: 'clerk-student-a',
            status: { in: ['ACTIVE', 'CARRIED'] },
          },
        },
      },
    });
  });
});