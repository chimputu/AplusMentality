/**
 * Backfill University <-> Clerk Organization links on local database + Clerk Dev instance:
 * - Matches unlinked active universities to existing Clerk organizations by normalized name or slug.
 * - Creates missing Clerk organizations when none matches.
 *
 * SAFETY:
 * - Dry-run by default; pass `--confirm` to create orgs and update DB rows.
 * - Prints target DATABASE_URL host before acting.
 * - Refuses to run unless NODE_ENV !== 'production', DATABASE_URL points to localhost,
 *   CLERK_SECRET_KEY starts with `sk_test_`, and Clerk instance is ins_3GOp1PsbkrPLRUl30Q1HOiX2ado.
 *
 * Usage:
 *   npx tsx scripts/backfill-universities.ts            # dry run
 *   npx tsx scripts/backfill-universities.ts --confirm  # apply changes locally
 */
import { config as loadDotenv } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { assertSafeLocalSeedEnv } from '../prisma/seed-test-roles';
import { assertSafeClerkWriteEnv } from '../lib/clerk/safety';
import { normalizeSlug } from '../lib/clerk/organization-sync';

interface ClerkOrg {
  id: string;
  name: string;
  slug: string;
  image_url?: string | null;
  updated_at?: number;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

async function listAllClerkOrganizations(clerkSecretKey: string): Promise<ClerkOrg[]> {
  const results: ClerkOrg[] = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const res = await fetch(`https://api.clerk.com/v1/organizations?limit=${limit}&offset=${offset}`, {
      headers: {
        Authorization: `Bearer ${clerkSecretKey}`,
        'Content-Type': 'application/json',
      },
    });
    if (!res.ok) {
      throw new Error(`Clerk API error listing organizations: HTTP ${res.status}`);
    }
    const payload = (await res.json()) as { data?: ClerkOrg[] };
    const batch = payload.data ?? [];
    results.push(...batch);
    if (batch.length < limit) break;
    offset += limit;
  }

  return results;
}

async function createClerkOrganization(clerkSecretKey: string, name: string, slug: string): Promise<ClerkOrg> {
  const res = await fetch('https://api.clerk.com/v1/organizations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${clerkSecretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name, slug }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Clerk API error creating org "${name}": HTTP ${res.status} ${text}`);
  }
  return res.json() as Promise<ClerkOrg>;
}

async function main() {
  loadDotenv({ path: '.env.local', quiet: true });
  loadDotenv({ quiet: true });

  const confirm = process.argv.includes('--confirm');
  const connectionString = assertSafeLocalSeedEnv(process.env);
  const parsedDb = new URL(connectionString);
  const clerkEnv = assertSafeClerkWriteEnv({ allowLiveInProduction: false, env: process.env });

  console.log(`[backfill-universities] Target DB host: ${parsedDb.hostname}:${parsedDb.port || '5432'}/${parsedDb.pathname.replace(/^\//, '')}`);
  console.log(`[backfill-universities] Clerk mode: ${clerkEnv.mode} (${clerkEnv.frontendHost ?? 'dev'})`);
  console.log(`[backfill-universities] Mode: ${confirm ? 'CONFIRM (writing changes)' : 'DRY-RUN (no writes)'}`);

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const clerkSecretKey = process.env.CLERK_SECRET_KEY!;

  let linked = 0;
  let created = 0;
  let alreadyLinked = 0;

  try {
    const [universities, clerkOrgs] = await Promise.all([
      prisma.university.findMany({
        where: { archivedAt: null },
        select: { id: true, name: true, slug: true, clerkOrgId: true, logoUrl: true },
        orderBy: { name: 'asc' },
      }),
      listAllClerkOrganizations(clerkSecretKey),
    ]);

    const byName = new Map(clerkOrgs.map((o) => [normalizeName(o.name), o]));
    const bySlug = new Map(clerkOrgs.map((o) => [normalizeSlug(o.slug), o]));

    for (const uni of universities) {
      if (uni.clerkOrgId) {
        alreadyLinked++;
        continue;
      }

      const matched = byName.get(normalizeName(uni.name)) ?? bySlug.get(normalizeSlug(uni.slug));
      if (matched) {
        linked++;
        console.log(`  [${confirm ? 'link' : 'dry-run:link'}] "${uni.name}" (${uni.id}) -> Clerk org ${matched.id} (${matched.slug})`);
        if (confirm) {
          await prisma.university.update({
            where: { id: uni.id },
            data: {
              clerkOrgId: matched.id,
              clerkOrgSlug: matched.slug,
              logoUrl: matched.image_url ?? uni.logoUrl,
              lastSyncedAt: new Date(matched.updated_at || Date.now()),
            },
          });
        }
        continue;
      }

      created++;
      const targetSlug = normalizeSlug(uni.slug || uni.name);
      console.log(`  [${confirm ? 'create' : 'dry-run:create'}] "${uni.name}" (${uni.id}) -> create Clerk org slug="${targetSlug}"`);
      if (confirm) {
        const org = await createClerkOrganization(clerkSecretKey, uni.name, targetSlug);
        await prisma.university.update({
          where: { id: uni.id },
          data: {
            clerkOrgId: org.id,
            clerkOrgSlug: org.slug,
            logoUrl: org.image_url ?? uni.logoUrl,
            lastSyncedAt: new Date(org.updated_at || Date.now()),
          },
        });
      }
    }

    console.log(
      `[backfill-universities] Summary: alreadyLinked=${alreadyLinked}, linked=${linked}, created=${created}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[backfill-universities] Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
