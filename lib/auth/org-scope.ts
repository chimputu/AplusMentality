import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';

/**
 * Represents the active organization context of the current user.
 * Used for multi-tenant data isolation — each Clerk Organization maps
 * to exactly one Institution (tenant) in the database.
 *
 * - `orgRole` — Clerk's organization role (e.g., 'org:admin', 'org:member')
 * - `appRole` — Mapped application role (e.g., 'ADMIN', 'STUDENT')
 * - `institutionId` — The Prisma Institution ID for the active org (the tenant)
 */
export interface OrgScope {
  userId: string;
  clerkUserId: string;
  /**
   * Active Clerk org id, or null for a SUPER_ADMIN with no active org
   * (SUPER_ADMIN belongs to no organization by design).
   */
  clerkOrgId: string | null;
  /**
   * Tenant institution id. Null ONLY for SUPER_ADMIN, where null means
   * "global scope — all institutions". Callers must check `isSuperAdmin`
   * before using this as a filter (see buildCourseScopeWhere).
   */
  institutionId: string | null;
  institutionName: string | null;
  orgRole: string;
  appRole: string;
  isSuperAdmin: boolean;
  year: number | null;
  period: string | null;
}

/**
 * Maps Clerk organization roles to application role enum values.
 */
const ORG_ROLE_MAP: Record<string, string> = {
  'org:super_admin': 'SUPER_ADMIN',
  'org:admin': 'ADMIN',
  'org:tutor': 'TUTOR',
  'org:lecturer': 'LECTURER',
  'org:member': 'STUDENT',
};

/**
 * Resolve the current user's active organization scope.
 *
 * Uses Clerk's `auth()` to get the user's active organization (the one
 * they switched to via OrganizationSwitcher). Maps the Clerk org role
 * to an application role, then resolves the Institution for that org.
 *
 * Throws if:
 * - User is not authenticated
 * - User has no active organization (not onboarded)
 * - Institution not found for the Clerk org
 * - User not found in the database
 */
export async function getOrgScope(): Promise<OrgScope> {
  const { userId: clerkUserId, orgId, orgRole } = await auth();

  if (!clerkUserId) {
    throw new Error('User not authenticated');
  }

  const user = await prisma.user.findUnique({
    where: { clerkId: clerkUserId },
    select: {
      id: true,
      role: true,
      institutionId: true,
      year: true,
      period: true,
    },
  });

  if (!user) {
    throw new Error('User not found in database');
  }

  // SECURITY: isSuperAdmin is based solely on the Prisma role, not the Clerk org role.
  // The isSuperAdmin boolean field on the User model must not grant privileges independently.
  const isSuperAdmin = user.role === 'SUPER_ADMIN';

  // SUPER_ADMIN bypass: the Platform Owner belongs to no Clerk organization
  // and has institutionId = null by design (enforced by DB check constraint).
  // They must never be blocked by "no active organization" and their scope is
  // global (all institutions), regardless of any active Clerk org.
  if (isSuperAdmin) {
    let institutionName: string | null = null;
    if (orgId) {
      const institution = await prisma.university.findUnique({
        where: { clerkOrgId: orgId },
        select: { name: true },
      });
      institutionName = institution?.name ?? null;
    }
    return {
      userId: user.id,
      clerkUserId,
      clerkOrgId: orgId ?? null,
      institutionId: null,
      institutionName,
      orgRole: orgRole ?? 'org:super_admin',
      appRole: 'SUPER_ADMIN',
      isSuperAdmin: true,
      year: user.year,
      period: user.period,
    };
  }

  if (!orgId) {
    throw new Error('User has no active organization. Complete onboarding first.');
  }

  const institution = await prisma.university.findUnique({
    where: { clerkOrgId: orgId },
    select: { id: true, name: true },
  });

  if (!institution) {
    throw new Error(`Institution not found for Clerk org ${orgId}`);
  }

  const appRole = ORG_ROLE_MAP[orgRole ?? ''] || user.role;

  return {
    userId: user.id,
    clerkUserId,
    clerkOrgId: orgId,
    institutionId: institution.id,
    institutionName: institution.name,
    orgRole: orgRole ?? 'org:member',
    appRole,
    isSuperAdmin,
    year: user.year,
    period: user.period,
  };
}

/**
 * Resolve the current user's active organization scope, or return null
 * if the user has no active organization.
 *
 * Unlike `getOrgScope()`, this does NOT throw when the user lacks an org.
 * Use this for ADMIN/SUPER_ADMIN pages where the user may not have joined
 * a Clerk organization yet (they are exempt from onboarding).
 */
export async function getOrgScopeOrNull(): Promise<OrgScope | null> {
  try {
    return await getOrgScope();
  } catch {
    return null;
  }
}

/**
 * Build a Prisma WHERE clause for scoping Course queries to the current
 * user's organization, year, and period. Use this helper in any server
 * action or page that fetches courses to ensure multi-tenant isolation.
 *
 * Example:
 *   const scope = await getOrgScope();
 *   const courses = await prisma.course.findMany({
 *     where: buildCourseScopeWhere(scope),
 *   });
 */
export function buildCourseScopeWhere(scope: OrgScope): Record<string, unknown> {
  // SUPER_ADMIN bypasses institution scoping — they can see all courses
  const where: Record<string, unknown> = {};
  if (!scope.isSuperAdmin) {
    // Fail closed: a non-SUPER_ADMIN without an institution sees nothing,
    // never everything.
    where.institutionId = scope.institutionId ?? '__none__';
  }
  if (scope.year != null) where.year = scope.year;
  if (scope.period) where.period = scope.period;
  return where;
}
