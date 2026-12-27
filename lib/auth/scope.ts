import { getCachedAuth, getUserByClerkId } from '@/lib/auth';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';

/**
 * Represents the academic scope of the current user.
 * Used to filter all data queries so students only see content for their
 * university, year, and semester.
 *
 * - `mode: 'OWN'` — the user is viewing their own university's content.
 * - `mode: 'EXPLORING'` — the user is browsing another university (read-only).
 * - `mode: 'ADMIN'` — the user has an admin role; `ADMIN` remains institution-scoped.
 */
export interface ScopeContext {
  userId: string;
  clerkId?: string | null;
  role: string;
  institutionId: string | null;
  programmeId?: string | null;
  year: number | null;
  period: string | null;
  mode: 'OWN' | 'EXPLORING' | 'ADMIN';
  readOnly: boolean;
}

type CourseResourceWhere = {
  course?: Prisma.CourseWhereInput;
};

export class TenantScopeError extends Error {
  readonly status = 403;
  constructor(message: string) {
    super(message);
    this.name = 'TenantScopeError';
  }
}

/**
 * Single source of truth for tenant scope enforcement.
 * - SUPER_ADMIN: permitted globally (returns targetInstitutionId ?? actor.institutionId ?? null).
 * - All non-SUPER_ADMIN roles: MUST have a non-null `institutionId` (fails closed)
 *   and if `targetInstitutionId` is provided, it MUST match `actor.institutionId`.
 */
export function assertTenantScope(
  actor: { role?: string | null; institutionId?: string | null } | null | undefined,
  targetInstitutionId?: string | null,
): string | null {
  if (!actor?.role) {
    throw new TenantScopeError('Unauthorized');
  }

  if (actor.role === 'SUPER_ADMIN') {
    return targetInstitutionId ?? actor.institutionId ?? null;
  }

  if (!actor.institutionId) {
    throw new TenantScopeError('User must be assigned to an institution.');
  }

  if (targetInstitutionId !== undefined && targetInstitutionId !== actor.institutionId) {
    throw new TenantScopeError('Forbidden: cross-institution access denied.');
  }

  return actor.institutionId;
}

/**
 * Resolve the current user's academic scope.
 *
 * Returns the user's university, year, and semester so that every
 * data-fetching function can filter by these three fields.
 *
 * Super admins bypass filtering; institution admins are scoped to their university.
 * Students without a university profile return null scope fields.
 */
export async function getScopeContext(): Promise<ScopeContext> {
  const { userId: clerkId } = await getCachedAuth();

  if (!clerkId) {
    return {
      userId: '',
      clerkId: null,
      role: 'GUEST',
      institutionId: null,
      programmeId: null,
      year: null,
      period: null,
      mode: 'OWN',
      readOnly: true,
    };
  }

  const user = await getUserByClerkId(clerkId);

  if (!user) {
    return {
      userId: '',
      clerkId: null,
      role: 'GUEST',
      institutionId: null,
      programmeId: null,
      year: null,
      period: null,
      mode: 'OWN',
      readOnly: true,
    };
  }

  const isAdmin = user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

  return {
    userId: user.id,
    clerkId: user.clerkId,
    role: user.role,
    institutionId: user.institutionId,
    programmeId: user.programmeId,
    year: user.year,
    period: user.period,
    mode: isAdmin ? 'ADMIN' : 'OWN',
    readOnly: false,
  };
}

/**
 * Build a Prisma `where` clause for browsing the course catalogue (e.g.
 * discovering published courses available to self-enrol in).
 *
 * - SUPER_ADMIN: all courses.
 * - ADMIN: all courses in their institution.
 * - STUDENT: published courses in their own institution AND programme
 *   (fails closed if either is missing). Does NOT require an Enrollment.
 * - Other staff: delegates to `buildCourseScopeWhere`.
 */
export function buildCourseCatalogueScopeWhere(scope: ScopeContext): Prisma.CourseWhereInput {
  if (scope.role === 'SUPER_ADMIN') {
    return {};
  }

  // SECURITY: Fail closed — every non-SUPER_ADMIN role must belong to an institution
  if (!scope.institutionId) {
    return { id: { in: [] } };
  }

  if (scope.role === 'ADMIN') {
    return { programme: { institutionId: scope.institutionId } };
  }

  if (scope.role === 'STUDENT') {
    if (!scope.programmeId) {
      return { id: { in: [] } };
    }
    return {
      isPublished: true,
      programmeId: scope.programmeId,
      programme: {
        institutionId: scope.institutionId,
      },
    };
  }

  return buildCourseScopeWhere(scope);
}

/**
 * Build a Prisma `where` clause for Course queries scoped to the user's
 * academic context.
 *
 * Super admins get an empty where clause; institution admins are filtered by institution.
 * Students are scoped strictly to courses with an ACTIVE or CARRIED enrollment inside
 * their institution. Use `buildCourseCatalogueScopeWhere` for catalogue browsing.
 */
export function buildCourseScopeWhere(scope: ScopeContext): Prisma.CourseWhereInput {
  if (scope.role === 'SUPER_ADMIN') {
    return {};
  }

  // SECURITY: Fail closed — every non-SUPER_ADMIN role must belong to an institution
  if (!scope.institutionId) {
    return { id: { in: [] } };
  }

  if (scope.role === 'ADMIN') {
    return { programme: { institutionId: scope.institutionId } };
  }

  const where: Prisma.CourseWhereInput = {
    isPublished: true,
    programme: {
      institutionId: scope.institutionId,
    },
  };

  if (scope.role === 'STUDENT') {
    const enrollmentUserId = scope.clerkId ?? scope.userId;
    if (!enrollmentUserId) {
      return { id: { in: [] } };
    }
    where.enrollments = {
      some: {
        userId: enrollmentUserId,
        status: { in: ['ACTIVE', 'CARRIED'] },
      },
    };
    return where;
  }

  if (scope.year !== null && scope.year !== undefined) {
    where.year = scope.year;
  }

  if (scope.period !== null && scope.period !== undefined) {
    where.period = scope.period;
  }

  return where;
}

/**
 * Build a Prisma `where` clause for any resource that belongs to a Course
 * (LectureSlide, Quiz, Test, Assignment, PastPaper, Video).
 *
 * Filters by the course's programme → institution. Students are scoped to
 * courses where they have an ACTIVE or CARRIED enrollment inside their institution.
 */
export function buildCourseResourceScopeWhere(scope: ScopeContext): CourseResourceWhere {
  if (scope.role === 'SUPER_ADMIN') {
    return {};
  }

  // SECURITY: Fail closed when institutionId is null for any non-SUPER_ADMIN role
  if (!scope.institutionId) {
    return { course: { programme: { institutionId: { in: [] } } } };
  }

  if (scope.role === 'ADMIN') {
    return { course: { programme: { institutionId: scope.institutionId } } };
  }

  const where: CourseResourceWhere = {
    course: {
      programme: {
        institutionId: scope.institutionId,
      },
    },
  };

  if (scope.role === 'STUDENT') {
    const enrollmentUserId = scope.clerkId ?? scope.userId;
    if (!enrollmentUserId) {
      return { course: { id: { in: [] } } };
    }
    where.course = {
      ...where.course,
      enrollments: {
        some: {
          userId: enrollmentUserId,
          status: { in: ['ACTIVE', 'CARRIED'] },
        },
      },
    };
    return where;
  }

  if (scope.year !== null && scope.year !== undefined) {
    where.course = {
      ...where.course,
      year: scope.year,
    };
  }

  if (scope.period !== null && scope.period !== undefined) {
    where.course = {
      ...where.course,
      period: scope.period,
    };
  }

  return where;
}

/**
 * Build a Prisma `where` clause for course resources using a raw user object
 * (from `getAuthUser()` or `requireAuth()`). This avoids an extra DB call since
 * the user object already contains institutionId, year, and period.
 *
 * Super admins get no filter; all other roles fail closed when institutionId is null.
 * Students are scoped to ACTIVE or CARRIED enrollments inside their institution.
 */
export function buildCourseResourceScopeWhereFromUser(
  user: { clerkId?: string; role?: string; institutionId?: string | null; year?: number | null; period?: string | null } | null
): CourseResourceWhere {
  if (!user) {
    return { course: { programme: { institutionId: { in: [] } } } };
  }

  if (user.role === 'SUPER_ADMIN') {
    return {};
  }

  if (!user.institutionId) {
    return { course: { programme: { institutionId: { in: [] } } } };
  }

  if (user.role === 'ADMIN') {
    return { course: { programme: { institutionId: user.institutionId } } };
  }

  const where: CourseResourceWhere = {
    course: {
      programme: {
        institutionId: user.institutionId,
      },
    },
  };

  if (user.role === 'STUDENT') {
    if (!user.clerkId) {
      return { course: { id: { in: [] } } };
    }
    where.course = {
      ...where.course,
      enrollments: {
        some: {
          userId: user.clerkId,
          status: { in: ['ACTIVE', 'CARRIED'] },
        },
      },
    };
    return where;
  }

  if (user.year !== null && user.year !== undefined) {
    where.course = {
      ...where.course,
      year: user.year,
    };
  }

  if (user.period !== null && user.period !== undefined) {
    where.course = {
      ...where.course,
      period: user.period,
    };
  }

  return where;
}

/**
 * Verify that a resource (identified by its institutionId) belongs to the
 * current user's academic scope. Returns true if the user is an admin or
 * the resource's institution matches the user's institution.
 *
 * Used in IDOR protection for detail pages and write operations.
 */
export function isResourceInScope(
  scope: ScopeContext,
  resourceInstitutionId: string | null
): boolean {
  if (scope.role === 'SUPER_ADMIN') {
    return true;
  }

  if (scope.role === 'ADMIN') {
    return Boolean(scope.institutionId && resourceInstitutionId === scope.institutionId);
  }

  // If the user has no institution set, they can't access anything scoped
  if (!scope.institutionId) {
    return false;
  }

  return resourceInstitutionId === scope.institutionId;
}

/**
 * Full-scope IDOR check: verify that a course matches the user's institution
 * (via programme), year, AND period. Use this for detail pages where the
 * course object is already loaded from the database.
 *
 * Returns true for admins, false if any scope field mismatches.
 */
export function isResourceInFullScope(
  scope: ScopeContext,
  course: { programme?: { institutionId?: string | null } | null; year?: number | null; period?: string | null } | null
): boolean {
  if (scope.role === 'SUPER_ADMIN') return true;
  if (!course || !scope.institutionId) return false;
  if (course.programme?.institutionId !== scope.institutionId) return false;
  if (scope.role === 'ADMIN' || scope.role === 'STUDENT') return true;
  if (scope.year !== null && scope.year !== undefined && course.year !== scope.year) return false;
  if (scope.period !== null && scope.period !== undefined && course.period !== scope.period) return false;
  return true;
}

/**
 * Full-scope IDOR check using a raw user object (from `getAuthUser()`).
 * Verifies that a course matches the user's institution (via programme).
 * Students can access all years and periods within their own institution.
 * Fails closed when institutionId is null for non-SUPER_ADMIN.
 */
export function isResourceInFullScopeFromUser(
  user: { role?: string; institutionId?: string | null; year?: number | null; period?: string | null } | null,
  course: { programme?: { institutionId?: string | null } | null; year?: number | null; period?: string | null } | null
): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  if (!course || !user.institutionId) return false;
  if (course.programme?.institutionId !== user.institutionId) return false;
  if (user.role === 'ADMIN' || user.role === 'STUDENT') return true;
  if (user.year !== null && user.year !== undefined && course.year !== user.year) return false;
  if (user.period !== null && user.period !== undefined && course.period !== user.period) return false;
  return true;
}

/**
 * Check if a write operation is allowed.
 * Throws an error if the user is in exploration mode (browsing another university).
 */
export function assertWriteAllowed(scope: ScopeContext) {
  if (scope.role === 'SUPER_ADMIN') {
    return;
  }

  if (scope.role === 'ADMIN') {
    if (!scope.institutionId) {
      throw new Error('Admin must be assigned to an institution before writing.');
    }
    return;
  }

  if (scope.readOnly) {
    throw new Error(
      'You cannot perform this action while exploring another university.'
    );
  }
}

/**
 * Verify that a TUTOR or LECTURER is actually assigned to a course before
 * allowing write operations (upload video, create quiz, etc.).
 *
 * For TUTOR: checks TutorSpecialty or Course.tutorId (primary tutor).
 * For LECTURER: checks if the lecturer created the course (Course.createdBy).
 * For SUPER_ADMIN: always returns true. ADMIN is restricted to their institution.
 *
 * This is an async function because it needs to query the database for
 * TutorSpecialty records.
 */
export async function isUserAuthorizedForCourse(
  user: { id?: string; clerkId?: string; role?: string; institutionId?: string | null; year?: number | null; period?: string | null } | null,
  course: { id?: string; tutorId?: string | null; createdBy?: string; programme?: { institutionId?: string | null } | null; year?: number | null; period?: string | null } | null
): Promise<boolean> {
  if (!user || !course) return false;

  if (user.role === 'SUPER_ADMIN') return true;
  if (!user.institutionId || course.programme?.institutionId !== user.institutionId) return false;
  if (user.role === 'ADMIN') return true;

  // For STUDENT: access depends on an ACTIVE or CARRIED enrollment inside their institution
  if (user.role === 'STUDENT') {
    if (!user.clerkId || !course.id) return false;
    const enrollment = await prisma.enrollment.findFirst({
      where: {
        userId: user.clerkId,
        courseId: course.id,
        status: { in: ['ACTIVE', 'CARRIED'] },
      },
      select: { id: true },
    });
    return Boolean(enrollment);
  }

  // Check year/period scope for non-admin staff roles
  if (user.year !== null && user.year !== undefined && course.year !== user.year) return false;
  if (user.period !== null && user.period !== undefined && course.period !== user.period) return false;

  // For TUTOR: verify assignment via TutorSpecialty or primary tutor
  if (user.role === 'TUTOR') {
    if (!user.id) return false;

    // Check if user has a tutor profile
    const tutor = await prisma.tutor.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });

    if (tutor) {
      // Check if this tutor is the primary tutor of the course
      if (course.tutorId === tutor.id) return true;

      // Check if this tutor has a specialty for this course
      const specialty = await prisma.tutorSpecialty.findUnique({
        where: {
          tutorId_courseId: {
            tutorId: tutor.id,
            courseId: course.id!,
          },
        },
      });

      if (specialty) return true;
    }

    return false;
  }

  // For LECTURER: verify they created the course or are assigned to it
  if (user.role === 'LECTURER') {
    // Lecturer can manage courses they created (createdBy stores clerkId)
    if (user.clerkId && course.createdBy === user.clerkId) return true;

    // Check if lecturer has a tutor profile with specialty for this course
    // (some lecturers may also have tutor specialties)
    if (user.id) {
      const tutor = await prisma.tutor.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });

      if (tutor) {
        if (course.tutorId === tutor.id) return true;

        const specialty = await prisma.tutorSpecialty.findUnique({
          where: {
            tutorId_courseId: {
              tutorId: tutor.id,
              courseId: course.id!,
            },
          },
        });

        if (specialty) return true;
      }
    }

    return false;
  }

  // For STUDENT or other roles: basic scope check is sufficient for read access
  // but they shouldn't reach this function for write operations
  return true;
}
