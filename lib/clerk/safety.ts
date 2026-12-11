import { clerkClient } from '@clerk/nextjs/server';
import type { Role } from '@/generated/prisma/enums';

export const CLERK_DEV_INSTANCE_ID = 'ins_3GOp1PsbkrPLRUl30Q1HOiX2ado';
export const CLERK_DEV_FRONTEND_HOST = 'touched-hedgehog-43.clerk.accounts.dev';

export class UnsafeClerkEnvironmentError extends Error {
  readonly status = 500;
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeClerkEnvironmentError';
  }
}

export function decodeClerkPublishableKeyHost(publishableKey: string | undefined): string | null {
  if (!publishableKey) return null;
  const encoded = publishableKey.replace(/^pk_(test|live)_/, '');
  try {
    const decoded = Buffer.from(encoded, 'base64').toString('utf8').replace(/\$$/, '').trim().toLowerCase();
    if (/^[a-z0-9.-]+$/i.test(decoded) && decoded.includes('.')) {
      return decoded;
    }
  } catch {
    // Ignore malformed key
  }
  return null;
}

/**
 * Guard before any Clerk write operation.
 *
 * In development, test, and local scripts, refuses unless:
 * - CLERK_SECRET_KEY starts with `sk_test_`
 * - If NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is set, it points to the Dev instance
 *   (`touched-hedgehog-43.clerk.accounts.dev`, `ins_3GOp1PsbkrPLRUl30Q1HOiX2ado`)
 * - If CLERK_INSTANCE_ID is set, it equals `ins_3GOp1PsbkrPLRUl30Q1HOiX2ado`
 *
 * Live keys (`sk_live_`) are permitted ONLY when `allowLiveInProduction` is true
 * AND `env.NODE_ENV === 'production'` (or explicitly opted in via CLI flag).
 */
export function assertSafeClerkWriteEnv(options?: {
  allowLiveInProduction?: boolean;
  env?: NodeJS.ProcessEnv;
}): { mode: 'test' | 'live'; frontendHost: string | null } {
  const env = options?.env ?? process.env;
  const secretKey = env.CLERK_SECRET_KEY?.trim() ?? '';
  const publishableKey = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
  const instanceId = env.CLERK_INSTANCE_ID?.trim();
  const frontendHost = decodeClerkPublishableKeyHost(publishableKey);

  if (!secretKey) {
    throw new UnsafeClerkEnvironmentError('CLERK_SECRET_KEY is not configured.');
  }

  const isLiveKey = secretKey.startsWith('sk_live_');
  const isTestKey = secretKey.startsWith('sk_test_');

  if (!isTestKey && !isLiveKey) {
    throw new UnsafeClerkEnvironmentError('CLERK_SECRET_KEY has an unrecognized prefix (expected sk_test_ or sk_live_).');
  }

  if (isLiveKey) {
    const allowLive = options?.allowLiveInProduction === true && env.NODE_ENV === 'production';
    if (!allowLive) {
      throw new UnsafeClerkEnvironmentError(
        `REFUSED: Live Clerk key detected outside approved production mode. Expected sk_test_ for dev instance ${CLERK_DEV_INSTANCE_ID}.`,
      );
    }
    return { mode: 'live', frontendHost };
  }

  // Test mode: enforce that if a publishable key or instance ID is configured, it matches our Dev instance
  if (publishableKey && !publishableKey.startsWith('pk_test_')) {
    throw new UnsafeClerkEnvironmentError(
      `REFUSED: Publishable key is not a test key while secret key is sk_test_ (expected dev instance ${CLERK_DEV_INSTANCE_ID}).`,
    );
  }
  if (frontendHost && frontendHost !== CLERK_DEV_FRONTEND_HOST) {
    throw new UnsafeClerkEnvironmentError(
      `REFUSED: Clerk publishable key host "${frontendHost}" does not match approved Dev instance "${CLERK_DEV_FRONTEND_HOST}" (${CLERK_DEV_INSTANCE_ID}).`,
    );
  }
  if (instanceId && instanceId !== CLERK_DEV_INSTANCE_ID) {
    throw new UnsafeClerkEnvironmentError(
      `REFUSED: CLERK_INSTANCE_ID "${instanceId}" does not match approved Dev instance "${CLERK_DEV_INSTANCE_ID}".`,
    );
  }

  return { mode: 'test', frontendHost };
}

/**
 * Mirror authoritative DB role and institutionId into Clerk user publicMetadata.
 * Role and institution live in Postgres; Clerk publicMetadata is a read-only mirror
 * and is never trusted from client input.
 */
export async function mirrorUserRoleMetadataToClerk(
  clerkId: string,
  role: Role,
  institutionId: string | null,
): Promise<{ success: boolean; error?: string }> {
  try {
    assertSafeClerkWriteEnv({ allowLiveInProduction: process.env.NODE_ENV === 'production' });
    const client = await clerkClient();
    await client.users.updateUserMetadata(clerkId, {
      publicMetadata: {
        role,
        institutionId: role === 'SUPER_ADMIN' ? null : institutionId,
      },
    });
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to mirror role metadata to Clerk';
    console.warn('[Clerk Metadata] Failed to mirror publicMetadata:', message);
    return { success: false, error: message };
  }
}
