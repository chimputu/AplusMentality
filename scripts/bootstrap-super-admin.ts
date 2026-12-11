/**
 * Bootstrap the first SUPER_ADMIN manually by explicit Clerk User ID.
 *
 * SECURITY:
 * - Takes the Clerk user ID explicitly as a CLI argument (`user_...`).
 * - NEVER grants SUPER_ADMIN from an environment variable or email match.
 * - Dry-run by default; requires `--confirm` to write.
 * - Prints the target DATABASE_URL host and Clerk key mode before acting.
 * - Refuses live Clerk keys (`sk_live_`) or non-localhost databases unless
 *   `--allow-production` is ALSO passed (for manual production bootstrap by the operator).
 *
 * Usage:
 *   npx tsx scripts/bootstrap-super-admin.ts user_3GP18NLcAQ3lM8t6PE3xm1s8XKr
 *   npx tsx scripts/bootstrap-super-admin.ts user_3GP18NLcAQ3lM8t6PE3xm1s8XKr --confirm
 *   npx tsx scripts/bootstrap-super-admin.ts user_... --confirm --allow-production
 */
import { config as loadDotenv } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { assertSafeClerkWriteEnv } from '../lib/clerk/safety';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function parseBootstrapArgs(argv: string[]) {
  let clerkUserId: string | null = null;
  let confirm = false;
  let allowProduction = false;

  for (const arg of argv) {
    if (arg === '--confirm') {
      confirm = true;
    } else if (arg === '--allow-production') {
      allowProduction = true;
    } else if (arg.startsWith('--clerk-user-id=')) {
      clerkUserId = arg.slice('--clerk-user-id='.length).trim();
    } else if (!arg.startsWith('--') && !clerkUserId) {
      clerkUserId = arg.trim();
    }
  }

  if (!clerkUserId || !/^user_[a-zA-Z0-9]+$/.test(clerkUserId)) {
    throw new Error(
      'A valid Clerk user ID argument (e.g. user_...) is required. SUPER_ADMIN is never granted from env vars or email matching.',
    );
  }

  return { clerkUserId, confirm, allowProduction };
}

async function mirrorPublicMetadata(clerkSecretKey: string, clerkUserId: string) {
  const res = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(clerkUserId)}/metadata`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${clerkSecretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      public_metadata: {
        role: 'SUPER_ADMIN',
        institutionId: null,
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed to mirror publicMetadata in Clerk: HTTP ${res.status} ${text}`);
  }
}

async function fetchClerkUser(clerkSecretKey: string, clerkUserId: string) {
  const res = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(clerkUserId)}`, {
    headers: {
      Authorization: `Bearer ${clerkSecretKey}`,
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`Clerk user ${clerkUserId} could not be fetched (HTTP ${res.status}).`);
  }
  return res.json() as Promise<{
    id: string;
    first_name: string | null;
    last_name: string | null;
    username: string | null;
    image_url: string | null;
    primary_email_address_id: string | null;
    email_addresses: Array<{
      id: string;
      email_address: string;
      verification?: { status?: string | null } | null;
    }>;
  }>;
}

async function main() {
  loadDotenv({ path: '.env.local', quiet: true });
  loadDotenv({ quiet: true });

  const { clerkUserId, confirm, allowProduction } = parseBootstrapArgs(process.argv.slice(2));
  const rawDbUrl = process.env.DATABASE_URL?.trim();
  if (!rawDbUrl) {
    throw new Error('REFUSED: DATABASE_URL is not set.');
  }

  const parsedDb = new URL(rawDbUrl);
  const dbHost = parsedDb.hostname.toLowerCase();
  const isLocalDb = LOCAL_HOSTS.has(dbHost);

  console.log(`[bootstrap-super-admin] Target DB host: ${dbHost}:${parsedDb.port || '5432'}/${parsedDb.pathname.replace(/^\//, '')}`);
  console.log(`[bootstrap-super-admin] Target Clerk user ID: ${clerkUserId}`);
  console.log(`[bootstrap-super-admin] Mode: ${confirm ? 'CONFIRM (will write)' : 'DRY-RUN (no writes)'}`);

  if (!isLocalDb && !allowProduction) {
    throw new Error(
      `REFUSED: Target database host "${dbHost}" is not localhost. Re-run with --allow-production to intentionally bootstrap a non-local database.`,
    );
  }

  const clerkEnv = assertSafeClerkWriteEnv({
    allowLiveInProduction: allowProduction,
    env: allowProduction ? { ...process.env, NODE_ENV: 'production' } : process.env,
  });
  console.log(`[bootstrap-super-admin] Clerk key mode: ${clerkEnv.mode} (${clerkEnv.frontendHost ?? 'unknown-host'})`);

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: rawDbUrl }) });

  try {
    const existing = await prisma.user.findUnique({
      where: { clerkId: clerkUserId },
      select: { id: true, clerkId: true, email: true, role: true, institutionId: true },
    });

    const existingSuperAdmins = await prisma.user.count({
      where: { role: 'SUPER_ADMIN', NOT: { clerkId: { startsWith: 'deleted_' } } },
    });
    console.log(`[bootstrap-super-admin] Existing active SUPER_ADMIN count: ${existingSuperAdmins}`);

    if (!confirm) {
      if (existing) {
        console.log(
          `[DRY-RUN] Would update User ${existing.id} (${existing.clerkId}, ${existing.email}): role ${existing.role} -> SUPER_ADMIN, institutionId ${existing.institutionId} -> null, and mirror Clerk publicMetadata.`,
        );
      } else {
        console.log(
          `[DRY-RUN] User ${clerkUserId} not in Postgres yet; with --confirm would fetch verified profile from Clerk, create SUPER_ADMIN row (institutionId=null), and mirror Clerk publicMetadata.`,
        );
      }
      console.log('[DRY-RUN] No changes written. Re-run with --confirm to apply.');
      return;
    }

    const clerkSecretKey = process.env.CLERK_SECRET_KEY!;
    const clerkUser = await fetchClerkUser(clerkSecretKey, clerkUserId);
    const primaryEmailObj =
      clerkUser.email_addresses.find((e) => e.id === clerkUser.primary_email_address_id) ??
      clerkUser.email_addresses[0];
    if (!primaryEmailObj?.email_address || primaryEmailObj.verification?.status !== 'verified') {
      throw new Error('REFUSED: Target Clerk user must have a verified primary email address.');
    }

    const email = primaryEmailObj.email_address.trim().toLowerCase();
    const firstName = clerkUser.first_name?.trim() || null;
    const lastName = clerkUser.last_name?.trim() || null;
    const name = `${firstName || ''} ${lastName || ''}`.trim() || null;

    const saved = await prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { clerkId: clerkUserId },
        update: {
          role: 'SUPER_ADMIN',
          institutionId: null,
          clerkOrgId: null,
          clerkOrgRole: null,
          onboarded: true,
          email,
          emailVerified: true,
        },
        create: {
          clerkId: clerkUserId,
          email,
          emailVerified: true,
          username: clerkUser.username?.trim().toLowerCase() || email,
          firstName,
          lastName,
          name,
          imageUrl: clerkUser.image_url?.trim() || null,
          role: 'SUPER_ADMIN',
          institutionId: null,
          onboarded: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: 'cli:bootstrap-super-admin',
          action: 'user.super_admin.bootstrapped',
          targetType: 'user',
          targetId: user.id,
          metadata: {
            clerkId: clerkUserId,
            email,
            previousRole: existing?.role ?? null,
            dbHost,
          },
        },
      });

      return user;
    });

    await mirrorPublicMetadata(clerkSecretKey, clerkUserId);
    console.log(`[bootstrap-super-admin] Bootstrapped SUPER_ADMIN: id=${saved.id}, clerkId=${saved.clerkId}, email=${saved.email}, institutionId=null`);
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/bootstrap-super-admin.ts');

if (isDirectExecution) {
  main().catch((err) => {
    console.error('[bootstrap-super-admin] Error:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
