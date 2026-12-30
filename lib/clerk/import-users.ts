import type { Role } from '@/generated/prisma/enums';
import { extractClerkIdentity, type ClerkUserPayload } from '@/lib/clerk/user-sync';
import { resolveEventTimestamp } from '@/lib/clerk/organization-sync';

export interface ExistingDbUserForImport {
  id: string;
  clerkId: string;
  email: string;
  role: Role;
  institutionId: string | null;
  onboarded: boolean;
}

export interface PlannedCreateUser {
  clerkId: string;
  email: string;
  maskedEmail: string;
  emailVerified: true;
  phone: string | null;
  username: string;
  firstName: string | null;
  lastName: string | null;
  name: string | null;
  imageUrl: string | null;
  banned: boolean;
  locked: boolean;
  role: 'STUDENT';
  institutionId: null;
  onboarded: false;
  lastSyncedAt: Date;
}

export interface PlannedResetOnboarding {
  id: string;
  clerkId: string;
  maskedEmail: string;
  role: 'STUDENT';
}

export interface SkippedImportUser {
  clerkId: string;
  maskedEmail: string;
  reason: 'unverified_email' | 'no_email' | 'email_conflict';
  existingClerkId?: string;
  existingRole?: Role;
}

export interface ClerkUserImportPlan {
  toCreate: PlannedCreateUser[];
  toResetOnboarding: PlannedResetOnboarding[];
  skippedUnverified: SkippedImportUser[];
  skippedNoEmail: SkippedImportUser[];
  skippedConflicts: SkippedImportUser[];
  unchangedCount: number;
  totalClerkUsers: number;
}

/**
 * Masks an email address so logs never expose full user emails.
 * Example: "alice.smith@example.com" -> "al***@example.com"
 */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return '(none)';
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return '***';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

/**
 * Determines whether a Clerk secret key is test or live without ever returning or logging the key.
 */
export function detectClerkKeyMode(secretKey: string | undefined): 'test' | 'live' | 'unknown' {
  const trimmed = secretKey?.trim() ?? '';
  if (trimmed.startsWith('sk_test_')) return 'test';
  if (trimmed.startsWith('sk_live_')) return 'live';
  return 'unknown';
}

/**
 * Extracts only hostname, port, and database name from DATABASE_URL (never credentials/query string).
 */
export function parseDatabaseHost(connectionString: string | undefined): {
  host: string;
  port: string;
  database: string;
} {
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured.');
  }
  const parsed = new URL(connectionString);
  return {
    host: parsed.hostname,
    port: parsed.port || '5432',
    database: parsed.pathname.replace(/^\//, '') || '(default)',
  };
}

/**
 * Fetches all Clerk users across all pages using offset/limit pagination.
 */
export async function fetchAllClerkUsers(
  clerkSecretKey: string,
  options?: {
    pageSize?: number;
    fetchFn?: typeof fetch;
  },
): Promise<ClerkUserPayload[]> {
  const pageSize = Math.min(Math.max(options?.pageSize ?? 100, 1), 500);
  const fetchFn = options?.fetchFn ?? fetch;
  const users: ClerkUserPayload[] = [];
  let offset = 0;

  while (true) {
    const url = `https://api.clerk.com/v1/users?limit=${pageSize}&offset=${offset}`;
    const res = await fetchFn(url, {
      headers: {
        Authorization: `Bearer ${clerkSecretKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      throw new Error(`Clerk API error fetching users (offset=${offset}): HTTP ${res.status}`);
    }

    const page = (await res.json()) as ClerkUserPayload[];
    if (!Array.isArray(page) || page.length === 0) {
      break;
    }

    users.push(...page);
    if (page.length < pageSize) {
      break;
    }
    offset += page.length;
  }

  return users;
}

/**
 * Pure, idempotent planner for importing Clerk users into Postgres:
 * - Never changes roles or deletes anyone.
 * - Creates only missing Clerk users with verified primary email as STUDENT, onboarded=false, institutionId=null.
 * - Sets onboarded=false for existing STUDENTs who have no institutionId (only if currently onboarded=true).
 * - Skips unverified emails and email collisions (different clerkId) and reports them with masked emails.
 */
export function planClerkUserImport(
  clerkUsers: ReadonlyArray<ClerkUserPayload>,
  dbUsers: ReadonlyArray<ExistingDbUserForImport>,
): ClerkUserImportPlan {
  const byClerkId = new Map<string, ExistingDbUserForImport>();
  const byEmail = new Map<string, ExistingDbUserForImport>();

  for (const dbUser of dbUsers) {
    byClerkId.set(dbUser.clerkId, dbUser);
    if (dbUser.email && !dbUser.clerkId.startsWith('deleted_')) {
      byEmail.set(dbUser.email.trim().toLowerCase(), dbUser);
    }
  }

  const toCreate: PlannedCreateUser[] = [];
  const toResetOnboarding: PlannedResetOnboarding[] = [];
  const skippedUnverified: SkippedImportUser[] = [];
  const skippedNoEmail: SkippedImportUser[] = [];
  const skippedConflicts: SkippedImportUser[] = [];
  const seenEmailsInNewUsers = new Set<string>();
  const resetIds = new Set<string>();
  let unchangedCount = 0;

  for (const clerkUser of clerkUsers) {
    const existing = byClerkId.get(clerkUser.id);
    if (existing) {
      if (existing.role === 'STUDENT' && existing.institutionId === null && existing.onboarded) {
        if (!resetIds.has(existing.id)) {
          resetIds.add(existing.id);
          toResetOnboarding.push({
            id: existing.id,
            clerkId: existing.clerkId,
            maskedEmail: maskEmail(existing.email),
            role: 'STUDENT',
          });
        }
      } else {
        unchangedCount += 1;
      }
      continue;
    }

    const identity = extractClerkIdentity(clerkUser);
    if (!identity) {
      skippedNoEmail.push({
        clerkId: clerkUser.id,
        maskedEmail: '(none)',
        reason: 'no_email',
      });
      continue;
    }

    if (!identity.emailVerified) {
      skippedUnverified.push({
        clerkId: identity.clerkId,
        maskedEmail: maskEmail(identity.email),
        reason: 'unverified_email',
      });
      continue;
    }

    const conflictingDbUser = byEmail.get(identity.email);
    if (conflictingDbUser || seenEmailsInNewUsers.has(identity.email)) {
      skippedConflicts.push({
        clerkId: identity.clerkId,
        maskedEmail: maskEmail(identity.email),
        reason: 'email_conflict',
        ...(conflictingDbUser
          ? {
              existingClerkId: conflictingDbUser.clerkId,
              existingRole: conflictingDbUser.role,
            }
          : {}),
      });
      continue;
    }

    seenEmailsInNewUsers.add(identity.email);
    toCreate.push({
      clerkId: identity.clerkId,
      email: identity.email,
      maskedEmail: maskEmail(identity.email),
      emailVerified: true,
      phone: identity.phone,
      username: identity.username,
      firstName: identity.firstName,
      lastName: identity.lastName,
      name: identity.name,
      imageUrl: identity.imageUrl,
      banned: identity.banned,
      locked: identity.locked,
      role: 'STUDENT',
      institutionId: null,
      onboarded: false,
      lastSyncedAt: resolveEventTimestamp(clerkUser.updated_at ?? clerkUser.created_at ?? Date.now()),
    });
  }

  // Also catch any existing STUDENT rows in Postgres with no institution that are marked onboarded=true
  // even if they weren't returned in the Clerk listing (still never changes role or deletes anyone).
  for (const dbUser of dbUsers) {
    if (
      !dbUser.clerkId.startsWith('deleted_') &&
      dbUser.role === 'STUDENT' &&
      dbUser.institutionId === null &&
      dbUser.onboarded &&
      !resetIds.has(dbUser.id)
    ) {
      resetIds.add(dbUser.id);
      toResetOnboarding.push({
        id: dbUser.id,
        clerkId: dbUser.clerkId,
        maskedEmail: maskEmail(dbUser.email),
        role: 'STUDENT',
      });
    }
  }

  return {
    toCreate,
    toResetOnboarding,
    skippedUnverified,
    skippedNoEmail,
    skippedConflicts,
    unchangedCount,
    totalClerkUsers: clerkUsers.length,
  };
}
