// lib/clerk-org.ts — Utilities for managing Clerk organization memberships
// Used to add approved tutors to their institution's Clerk organization

export type ClerkOrgRole = 'org:super_admin' | 'org:admin' | 'org:tutor' | 'org:lecturer' | 'org:member';

/**
 * Maps Prisma Role enum values to Clerk organization roles.
 * Used when syncing from DB → Clerk.
 */
export const APP_ROLE_TO_CLERK: Record<string, ClerkOrgRole> = {
  ADMIN: 'org:admin',
  SUPER_ADMIN: 'org:super_admin',
  TUTOR: 'org:tutor',
  LECTURER: 'org:lecturer',
  STUDENT: 'org:member',
};

/**
 * Maps Clerk organization roles to Prisma Role enum values.
 * Used when syncing from Clerk → DB (webhooks).
 */
export type AppRole = 'ADMIN' | 'TUTOR' | 'LECTURER' | 'STUDENT' | 'SUPER_ADMIN';

export const CLERK_TO_APP_ROLE: Record<string, AppRole> = {
  'org:super_admin': 'SUPER_ADMIN',
  'org:admin': 'ADMIN',
  'org:tutor': 'TUTOR',
  'org:lecturer': 'LECTURER',
  'org:member': 'STUDENT',
};

/**
 * Add a user to a Clerk organization by its ID.
 * Calls the Clerk API to create an organization membership.
 */
export async function addUserToClerkOrg(
  userClerkId: string,
  orgId: string,
  role: ClerkOrgRole = 'org:member',
) {
  const clerkSecretKey = process.env.CLERK_SECRET_KEY;
  if (!clerkSecretKey) {
    console.warn('[Clerk Org] CLERK_SECRET_KEY not set, skipping org membership creation');
    return { success: false, error: 'CLERK_SECRET_KEY not configured' };
  }

  try {
    const response = await fetch(`https://api.clerk.com/v1/organizations/${orgId}/members/${userClerkId}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${clerkSecretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role }),
    });

    if (!response.ok) {
      // 409 means already a member — treat as success
      if (response.status === 409) {
        return { success: true, alreadyMember: true };
      }
      console.error('[Clerk Org] Failed to add user to org', { status: response.status });
      return { success: false, error: 'Clerk organization request failed', status: response.status };
    }

    return { success: true };
  } catch {
    console.error('[Clerk Org] Error adding user to org');
    return { success: false, error: 'Clerk organization request failed' };
  }
}

/**
 * Remove a user from a Clerk organization.
 */
export async function removeUserFromClerkOrg(userClerkId: string, orgId: string) {
  const clerkSecretKey = process.env.CLERK_SECRET_KEY;
  if (!clerkSecretKey) {
    console.warn('[Clerk Org] CLERK_SECRET_KEY not set, skipping org membership removal');
    return { success: false, error: 'CLERK_SECRET_KEY not configured' };
  }

  try {
    const response = await fetch(`https://api.clerk.com/v1/organizations/${orgId}/members/${userClerkId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${clerkSecretKey}`,
      },
    });

    if (!response.ok) {
      console.error('[Clerk Org] Failed to remove user from org', { status: response.status });
      return { success: false, error: 'Clerk organization request failed', status: response.status };
    }

    return { success: true };
  } catch {
    console.error('[Clerk Org] Error removing user from org');
    return { success: false, error: 'Clerk organization request failed' };
  }
}

/**
 * Update an existing Clerk organization membership's role.
 * Uses PATCH /v1/organizations/{org_id}/memberships/{user_id} to change the role.
 * If the user is not yet a member (404), falls back to adding them with the specified role.
 */
export async function updateUserClerkOrgRole(
  userClerkId: string,
  orgId: string,
  role: ClerkOrgRole,
) {
  const clerkSecretKey = process.env.CLERK_SECRET_KEY;
  if (!clerkSecretKey) {
    console.warn('[Clerk Org] CLERK_SECRET_KEY not set, skipping org role update');
    return { success: false, error: 'CLERK_SECRET_KEY not configured' };
  }

  try {
    const response = await fetch(
      `https://api.clerk.com/v1/organizations/${orgId}/memberships/${userClerkId}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${clerkSecretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role }),
      },
    );

    if (!response.ok) {
      // 404 means user is not a member — fall back to adding them
      if (response.status === 404) {
        return addUserToClerkOrg(userClerkId, orgId, role);
      }
      console.error('[Clerk Org] Failed to update user role', { status: response.status });
      return { success: false, error: 'Clerk organization request failed', status: response.status };
    }

    return { success: true };
  } catch {
    console.error('[Clerk Org] Error updating user role');
    return { success: false, error: 'Clerk organization request failed' };
  }
}

/**
 * Create a Clerk organization for an institution if one doesn't exist.
 */
export async function createClerkOrg(name: string, slug: string): Promise<{
  success: boolean;
  orgId?: string;
  slug?: string;
  alreadyExists?: boolean;
  error?: string;
  status?: number;
}> {
  const clerkSecretKey = process.env.CLERK_SECRET_KEY;
  if (!clerkSecretKey) {
    console.warn('[Clerk Org] CLERK_SECRET_KEY not set, skipping org creation');
    return { success: false, error: 'CLERK_SECRET_KEY not configured' };
  }

  const postOrg = async (payload: { name: string; slug?: string }) => {
    const response = await fetch('https://api.clerk.com/v1/organizations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${clerkSecretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => null);
    return { response, data };
  };

  try {
    let { response, data } = await postOrg({ name, slug });

    // Slug-disabled Clerk instance: Clerk rejects the slug param (403
    // organization_slugs_disabled) — retry name-only and use Clerk's generated slug.
    const errCode = data?.errors?.[0]?.code as string | undefined;
    if (!response.ok && errCode === 'organization_slugs_disabled') {
      ({ response, data } = await postOrg({ name }));
    }

    if (!response.ok) {
      // 409 means org already exists
      if (response.status === 409) {
        return { success: true, alreadyExists: true };
      }
      console.error('[Clerk Org] Failed to create org', { status: response.status });
      return { success: false, error: 'Clerk organization request failed', status: response.status };
    }

    return { success: true, orgId: data.id, slug: data.slug };
  } catch {
    console.error('[Clerk Org] Error creating org');
    return { success: false, error: 'Clerk organization request failed' };
  }
}
