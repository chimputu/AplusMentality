import { cache } from 'react';
import { auth } from '@clerk/nextjs/server';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { prisma } from './prisma';
import { withRetry } from './retry';
import type { User } from '../generated/prisma/client';
import type { Role } from '../generated/prisma/enums';

/** User with institution relation included — matches the include shape in requireAuth/getAuthUser */
type UserWithInstitution = User & {
  institution: { shortName: string | null; name: string } | null;
};

/** Per-request memoized Clerk auth lookup (fresh on every new HTTP request). */
export const getCachedAuth = cache(() => auth());

/**
 * Per-request memoized Prisma user lookup keyed by clerkId.
 * Eliminates duplicate DB round trips when layout, page, and getScopeContext()
 * all resolve the current user during the same Server Component render.
 * Never persists across HTTP requests.
 */
export const getUserByClerkId = cache(
  async (clerkId: string): Promise<UserWithInstitution | null> =>
    withRetry(
      () =>
        prisma.user.findUnique({
          where: { clerkId },
          include: {
            institution: { select: { shortName: true, name: true } },
          },
        }),
      { attempts: 3, delayMs: 500 },
    ),
);

/** Return type for authenticated page routes */
export interface AuthResult {
  userId: string;
  role: Role;
  user: UserWithInstitution;
}

/** Return type for API routes — nullable when unauthenticated */
export type ApiAuthResult = AuthResult | null;

/**
 * Opt the current request out of static prerendering so role + institutionId
 * are always read fresh from Prisma. The database is the live source of
 * truth for roles — never trust cached Clerk JWT `sessionClaims`, which can
 * lag an admin role change until the session token rotates. `connection()`
 * throws outside a request scope (e.g. unit tests); ignore it there.
 */
export async function ensureDynamicRequest(): Promise<void> {
  try {
    await connection();
  } catch {
    // Non-request context (tests) — freshness is enforced by the DB read below.
  }
}

// Role hierarchy from lowest to highest privilege
export const ROLE_HIERARCHY: Role[] = ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'];

/**
 * Enforce role hierarchy: a user can only modify users with strictly lower roles.
 * SUPER_ADMIN bypasses all checks.
 * Returns { allowed: true } or { allowed: false, reason: string }.
 */
export function checkRoleHierarchy(
  requesterRole: Role,
  targetRole: Role,
  newRole: Role
): { allowed: boolean; reason?: string } {
  // SUPER_ADMIN can do anything
  if (requesterRole === 'SUPER_ADMIN') return { allowed: true };

  const requesterIndex = ROLE_HIERARCHY.indexOf(requesterRole);
  const targetIndex = ROLE_HIERARCHY.indexOf(targetRole);
  const newIndex = ROLE_HIERARCHY.indexOf(newRole);

  // Cannot modify users with equal or higher role
  if (requesterIndex <= targetIndex) {
    return { allowed: false, reason: 'You cannot modify a user with equal or higher privileges.' };
  }

  // Cannot promote to a role equal to or higher than your own
  if (newIndex >= requesterIndex) {
    return { allowed: false, reason: 'You cannot promote a user to a role equal to or higher than your own.' };
  }

  return { allowed: true };
}

// Map Prisma roles to default dashboard paths
const ROLE_TO_DEFAULT_DASHBOARD: Record<string, string> = {
  STUDENT: '/student',
  TUTOR: '/tutor',
  LECTURER: '/lecturer',
  ADMIN: '/admin',
  SUPER_ADMIN: '/admin',
};

/**
 * Require authentication for page routes. Uses redirects (safe for pages).
 * Does NOT create users — relies on the Clerk webhook to provision records.
 * If the user is not found in the database, redirects to onboarding.
 */
export async function requireAuth(allowedRoles?: string[]): Promise<AuthResult> {
  await ensureDynamicRequest();
  const { userId } = await getCachedAuth();

  if (!userId) {
    redirect('/sign-in');
  }

  let user: UserWithInstitution | null;
  try {
    user = await getUserByClerkId(userId);
  } catch (err: unknown) {
    const code = typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string'
      ? err.code
      : undefined;
    console.error('[requireAuth] DB query failed', code ? { code } : {});
    redirect('/unauthorized?reason=db_error');
  }

  // SECURITY: Do not create users as a side effect of authentication.
  // The Clerk webhook provisions user records idempotently.
  // If the user is not found, redirect to onboarding to trigger provisioning.
  if (!user) {
    console.warn('[requireAuth] User not found in database');
    redirect('/onboarding');
  }

  const role = user.role;
  if (allowedRoles && !allowedRoles.includes(role)) {
    console.warn('[requireAuth] Role mismatch');
    const defaultDashboard = ROLE_TO_DEFAULT_DASHBOARD[role] || '/student';
    redirect(defaultDashboard);
  }

  return { userId, role, user };
}

/**
 * Get the authenticated user without redirects — safe for API routes.
 * Does NOT create users — relies on the Clerk webhook to provision records.
 * Returns null if not authenticated or user not found in DB.
 */
export async function getAuthUser(allowedRoles?: string[]): Promise<ApiAuthResult> {
  await ensureDynamicRequest();
  const { userId } = await getCachedAuth();
  if (!userId) return null;

  let user: UserWithInstitution | null;
  try {
    user = await getUserByClerkId(userId);
  } catch (err: unknown) {
    const code = typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string'
      ? err.code
      : undefined;
    console.error('[getAuthUser] Database query failed', code ? { code } : {});
    return null;
  }

  // SECURITY: Do not create users as a side effect of authentication.
  // The Clerk webhook provisions user records idempotently.
  if (!user) {
    console.warn('[getAuthUser] User not found in database');
    return null;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) return null;
  return { userId, role: user.role, user };
}