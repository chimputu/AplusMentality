/**
 * Backfill existing Postgres User rows from Clerk Development instance:
 * - Syncs firstName, lastName, name, username, primary email + emailVerified,
 *   phone, imageUrl, banned, locked, and heals `@account.invalid` placeholder emails.
 *
 * SAFETY:
 * - Dry-run by default; pass `--confirm` to persist writes.
 * - Prints target DATABASE_URL host before acting.
 * - Refuses to run unless NODE_ENV !== 'production', DATABASE_URL points to localhost,
 *   CLERK_SECRET_KEY starts with `sk_test_`, and Clerk instance is ins_3GOp1PsbkrPLRUl30Q1HOiX2ado.
 *
 * Usage:
 *   npx tsx scripts/backfill-clerk-users.ts            # dry run
 *   npx tsx scripts/backfill-clerk-users.ts --confirm  # apply changes locally
 */
import { config as loadDotenv } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { assertSafeLocalSeedEnv } from '../prisma/seed-test-roles';
import { assertSafeClerkWriteEnv } from '../lib/clerk/safety';
import { isPlaceholderEmail } from '../lib/auth/email-utils';

interface ClerkBackendUser {
  id: string;
  first_name: string | null;
  last_name: string | null;
  username: string | null;
  image_url: string | null;
  banned: boolean;
  locked: boolean;
  updated_at: number;
  primary_email_address_id: string | null;
  email_addresses: Array<{
    id: string;
    email_address: string;
    verification?: { status?: string | null } | null;
  }>;
  primary_phone_number_id: string | null;
  phone_numbers: Array<{
    id: string;
    phone_number: string;
  }>;
}

async function fetchClerkUser(clerkSecretKey: string, clerkId: string): Promise<ClerkBackendUser | null> {
  const res = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(clerkId)}`, {
    headers: {
      Authorization: `Bearer ${clerkSecretKey}`,
      'Content-Type': 'application/json',
    },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Clerk API error fetching ${clerkId}: HTTP ${res.status}`);
  }
  return res.json() as Promise<ClerkBackendUser>;
}

async function main() {
  loadDotenv({ path: '.env.local', quiet: true });
  loadDotenv({ quiet: true });

  const confirm = process.argv.includes('--confirm');
  const connectionString = assertSafeLocalSeedEnv(process.env);
  const parsedDb = new URL(connectionString);
  const clerkEnv = assertSafeClerkWriteEnv({ allowLiveInProduction: false, env: process.env });

  console.log(`[backfill-clerk-users] Target DB host: ${parsedDb.hostname}:${parsedDb.port || '5432'}/${parsedDb.pathname.replace(/^\//, '')}`);
  console.log(`[backfill-clerk-users] Clerk mode: ${clerkEnv.mode} (${clerkEnv.frontendHost ?? 'dev'})`);
  console.log(`[backfill-clerk-users] Mode: ${confirm ? 'CONFIRM (writing changes)' : 'DRY-RUN (no writes)'}`);

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const clerkSecretKey = process.env.CLERK_SECRET_KEY!;

  let checked = 0;
  let updated = 0;
  let placeholdersFixed = 0;
  let missingInClerk = 0;

  try {
    const users = await prisma.user.findMany({
      where: { NOT: { clerkId: { startsWith: 'deleted_' } } },
      select: {
        id: true,
        clerkId: true,
        email: true,
        emailVerified: true,
        phone: true,
        username: true,
        firstName: true,
        lastName: true,
        name: true,
        imageUrl: true,
        banned: true,
        locked: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    for (const dbUser of users) {
      checked++;
      const clerkUser = await fetchClerkUser(clerkSecretKey, dbUser.clerkId);
      if (!clerkUser) {
        missingInClerk++;
        console.log(`  [skip] ${dbUser.clerkId} (${dbUser.email}) — not found in Clerk`);
        continue;
      }

      const primaryEmailObj =
        clerkUser.email_addresses.find((e) => e.id === clerkUser.primary_email_address_id) ??
        clerkUser.email_addresses[0];
      const nextEmail = primaryEmailObj?.email_address?.trim().toLowerCase() ?? dbUser.email;
      const nextEmailVerified = primaryEmailObj?.verification?.status === 'verified';

      const primaryPhoneObj =
        clerkUser.phone_numbers.find((p) => p.id === clerkUser.primary_phone_number_id) ??
        clerkUser.phone_numbers[0];
      const nextPhone = primaryPhoneObj?.phone_number?.trim() || null;

      const nextFirstName = clerkUser.first_name?.trim() || null;
      const nextLastName = clerkUser.last_name?.trim() || null;
      const nextName = `${nextFirstName || ''} ${nextLastName || ''}`.trim() || null;
      const nextUsername = clerkUser.username?.trim()
        ? clerkUser.username.trim().replace(/^@/, '').toLowerCase()
        : nextEmail;
      const nextImageUrl = clerkUser.image_url?.trim() || null;
      const nextBanned = Boolean(clerkUser.banned);
      const nextLocked = Boolean(clerkUser.locked);

      const wasPlaceholder = isPlaceholderEmail(dbUser.email) && !isPlaceholderEmail(nextEmail);
      const changed =
        dbUser.email !== nextEmail ||
        dbUser.emailVerified !== nextEmailVerified ||
        (dbUser.phone ?? null) !== nextPhone ||
        (dbUser.username ?? null) !== nextUsername ||
        (dbUser.firstName ?? null) !== nextFirstName ||
        (dbUser.lastName ?? null) !== nextLastName ||
        (dbUser.name ?? null) !== nextName ||
        (dbUser.imageUrl ?? null) !== nextImageUrl ||
        dbUser.banned !== nextBanned ||
        dbUser.locked !== nextLocked;

      if (!changed) continue;

      if (wasPlaceholder) placeholdersFixed++;
      updated++;
      console.log(
        `  [${confirm ? 'update' : 'dry-run'}] ${dbUser.clerkId}: email=${dbUser.email} -> ${nextEmail} (verified=${nextEmailVerified})${wasPlaceholder ? ' [HEALED PLACEHOLDER]' : ''}`,
      );

      if (confirm) {
        await prisma.user.update({
          where: { id: dbUser.id },
          data: {
            email: nextEmail,
            emailVerified: nextEmailVerified,
            phone: nextPhone,
            username: nextUsername,
            firstName: nextFirstName,
            lastName: nextLastName,
            name: nextName,
            imageUrl: nextImageUrl,
            banned: nextBanned,
            locked: nextLocked,
            lastSyncedAt: new Date(clerkUser.updated_at || Date.now()),
          },
        });
      }
    }

    console.log(
      `[backfill-clerk-users] Summary: checked=${checked}, toUpdate=${updated}, placeholdersFixed=${placeholdersFixed}, missingInClerk=${missingInClerk}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[backfill-clerk-users] Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
