/**
 * Import missing Clerk users into Postgres as STUDENT (onboarded=false, institutionId=null),
 * and reset onboarded=false for existing STUDENT records that have no institutionId.
 *
 * SAFETY:
 * - Dry-run by default; pass `--confirm` to write changes.
 * - Never changes roles or deletes anyone.
 * - Skips unverified emails and conflicting emails (different clerkId) and lists them (masked).
 * - Prints only the database host and Clerk key mode (test/live) — NEVER keys, connection strings,
 *   or full email addresses.
 * - Idempotent: safe to run multiple times.
 *
 * Usage:
 *   npx tsx scripts/import-clerk-users.ts            # dry run
 *   npx tsx scripts/import-clerk-users.ts --confirm  # apply changes
 */
import { config as loadDotenv } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import {
  detectClerkKeyMode,
  fetchAllClerkUsers,
  parseDatabaseHost,
  planClerkUserImport,
} from '../lib/clerk/import-users';

async function main() {
  loadDotenv({ path: '.env.local', quiet: true });
  loadDotenv({ quiet: true });

  const confirm = process.argv.includes('--confirm');
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const clerkSecretKey = process.env.CLERK_SECRET_KEY?.trim();

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured.');
  }
  if (!clerkSecretKey) {
    throw new Error('CLERK_SECRET_KEY is not configured.');
  }

  const keyMode = detectClerkKeyMode(clerkSecretKey);
  if (keyMode === 'unknown') {
    throw new Error('CLERK_SECRET_KEY has an unrecognized prefix (expected test or live key).');
  }

  const dbInfo = parseDatabaseHost(databaseUrl);

  console.log(`[import-clerk-users] Database host: ${dbInfo.host}:${dbInfo.port}/${dbInfo.database}`);
  console.log(`[import-clerk-users] Clerk key mode: ${keyMode}`);
  console.log(`[import-clerk-users] Mode: ${confirm ? 'CONFIRM (writing changes)' : 'DRY-RUN (no writes)'}`);

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

  try {
    const [clerkUsers, dbUsers] = await Promise.all([
      fetchAllClerkUsers(clerkSecretKey),
      prisma.user.findMany({
        select: {
          id: true,
          clerkId: true,
          email: true,
          role: true,
          institutionId: true,
          onboarded: true,
        },
      }),
    ]);

    const plan = planClerkUserImport(clerkUsers, dbUsers);

    console.log('\n[import-clerk-users] Plan Summary:');
    console.log(`  Clerk users read:                  ${plan.totalClerkUsers}`);
    console.log(`  Existing DB users checked:         ${dbUsers.length}`);
    console.log(`  To create (STUDENT, onboarded=false): ${plan.toCreate.length}`);
    console.log(`  To reset onboarded=false:          ${plan.toResetOnboarding.length}`);
    console.log(`  Unchanged:                         ${plan.unchangedCount}`);
    console.log(`  Skipped (unverified email):        ${plan.skippedUnverified.length}`);
    console.log(`  Skipped (no email):                ${plan.skippedNoEmail.length}`);
    console.log(`  Skipped (email conflict):          ${plan.skippedConflicts.length}`);

    if (plan.toCreate.length > 0) {
      console.log('\n[import-clerk-users] Users to create:');
      for (const u of plan.toCreate) {
        console.log(`  + ${u.clerkId} (${u.maskedEmail}) -> role=STUDENT, institutionId=null, onboarded=false`);
      }
    }

    if (plan.toResetOnboarding.length > 0) {
      console.log('\n[import-clerk-users] Existing STUDENTs without institution to reset onboarded=false:');
      for (const u of plan.toResetOnboarding) {
        console.log(`  ~ ${u.clerkId} (${u.maskedEmail}) -> onboarded=false`);
      }
    }

    if (plan.skippedUnverified.length > 0) {
      console.log('\n[import-clerk-users] Skipped (unverified email):');
      for (const u of plan.skippedUnverified) {
        console.log(`  ! ${u.clerkId} (${u.maskedEmail})`);
      }
    }

    if (plan.skippedNoEmail.length > 0) {
      console.log('\n[import-clerk-users] Skipped (no email):');
      for (const u of plan.skippedNoEmail) {
        console.log(`  ! ${u.clerkId}`);
      }
    }

    if (plan.skippedConflicts.length > 0) {
      console.log('\n[import-clerk-users] Skipped (email conflict):');
      for (const u of plan.skippedConflicts) {
        console.log(
          `  ! ${u.clerkId} (${u.maskedEmail}) conflicts with ${u.existingClerkId ?? 'another pending Clerk user'}${u.existingRole ? ` [role=${u.existingRole}]` : ''}`,
        );
      }
    }

    if (!confirm) {
      console.log('\n[import-clerk-users] DRY-RUN complete. No database changes were made. Re-run with --confirm to apply.');
      return;
    }

    let createdCount = 0;
    let resetCount = 0;

    for (const u of plan.toCreate) {
      await prisma.user.create({
        data: {
          clerkId: u.clerkId,
          email: u.email,
          emailVerified: true,
          phone: u.phone,
          username: u.username,
          firstName: u.firstName,
          lastName: u.lastName,
          name: u.name,
          imageUrl: u.imageUrl,
          banned: u.banned,
          locked: u.locked,
          role: 'STUDENT',
          institutionId: null,
          onboarded: false,
          lastSyncedAt: u.lastSyncedAt,
        },
      });
      createdCount += 1;
    }

    if (plan.toResetOnboarding.length > 0) {
      const result = await prisma.user.updateMany({
        where: {
          id: { in: plan.toResetOnboarding.map((u) => u.id) },
          role: 'STUDENT',
          institutionId: null,
          onboarded: true,
        },
        data: { onboarded: false },
      });
      resetCount = result.count;
    }

    console.log(`\n[import-clerk-users] APPLIED: created=${createdCount}, resetOnboarded=${resetCount}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[import-clerk-users] Error:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
