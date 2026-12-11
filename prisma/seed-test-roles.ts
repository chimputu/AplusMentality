/**
 * Test-only seed script: 2 institutions × 5 roles (SUPER_ADMIN, ADMIN, LECTURER, TUTOR, STUDENT).
 *
 * SAFETY GUARD: Refuses to run unless NODE_ENV !== 'production' AND DATABASE_URL
 * points strictly to a localhost loopback database (localhost / 127.0.0.1 / ::1).
 *
 * Usage: npx tsx prisma/seed-test-roles.ts
 */
import { config as loadDotenv } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Role } from '../generated/prisma/client';

const ALLOWED_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function assertSafeLocalSeedEnv(env: NodeJS.ProcessEnv = process.env): string {
  if (env.NODE_ENV === 'production') {
    throw new Error('REFUSED: prisma/seed-test-roles.ts cannot run when NODE_ENV === "production".');
  }

  const rawUrl = env.DATABASE_URL?.trim();
  if (!rawUrl) {
    throw new Error('REFUSED: DATABASE_URL is not set.');
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('REFUSED: DATABASE_URL is not a valid URL.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_LOCAL_HOSTS.has(hostname)) {
    throw new Error(
      `REFUSED: prisma/seed-test-roles.ts only runs against localhost databases (got host "${hostname}").`
    );
  }

  return rawUrl;
}

const TEST_INSTITUTIONS = [
  {
    id: 'test-inst-alpha',
    slug: 'test-alpha-university',
    name: 'Test Alpha University',
    shortName: 'TAU',
    city: 'Lusaka',
    clerkOrgId: 'org_test_alpha_local',
  },
  {
    id: 'test-inst-beta',
    slug: 'test-beta-university',
    name: 'Test Beta University',
    shortName: 'TBU',
    city: 'Kabwe',
    clerkOrgId: 'org_test_beta_local',
  },
] as const;

const TEST_ROLES: Array<{ role: Role; clerkRole: string; slug: string }> = [
  { role: 'SUPER_ADMIN', clerkRole: 'org:super_admin', slug: 'super-admin' },
  { role: 'ADMIN', clerkRole: 'org:admin', slug: 'admin' },
  { role: 'LECTURER', clerkRole: 'org:lecturer', slug: 'lecturer' },
  { role: 'TUTOR', clerkRole: 'org:tutor', slug: 'tutor' },
  { role: 'STUDENT', clerkRole: 'org:member', slug: 'student' },
];

async function main() {
  loadDotenv({ path: '.env.local', quiet: true });
  loadDotenv({ quiet: true });

  const connectionString = assertSafeLocalSeedEnv(process.env);
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    for (const inst of TEST_INSTITUTIONS) {
      await prisma.university.upsert({
        where: { slug: inst.slug },
        update: {
          name: inst.name,
          shortName: inst.shortName,
          city: inst.city,
          isActive: true,
          isVerified: true,
          clerkOrgId: inst.clerkOrgId,
          clerkOrgSlug: inst.slug,
        },
        create: {
          id: inst.id,
          slug: inst.slug,
          name: inst.name,
          shortName: inst.shortName,
          city: inst.city,
          isActive: true,
          isVerified: true,
          clerkOrgId: inst.clerkOrgId,
          clerkOrgSlug: inst.slug,
        },
      });

      const university = await prisma.university.findUniqueOrThrow({ where: { slug: inst.slug } });

      for (const spec of TEST_ROLES) {
        const clerkId = `user_test_${inst.shortName.toLowerCase()}_${spec.slug}`;
        const email = `${spec.slug}@${inst.slug}.local.test`;

        await prisma.user.upsert({
          where: { clerkId },
          update: {
            email,
            role: spec.role,
            institutionId: university.id,
            clerkOrgId: inst.clerkOrgId,
            clerkOrgRole: spec.clerkRole,
            onboarded: true,
            year: 1,
            period: 'Semester 1',
          },
          create: {
            clerkId,
            email,
            username: `${inst.shortName.toLowerCase()}_${spec.slug.replace('-', '_')}`,
            firstName: inst.shortName,
            lastName: spec.role,
            name: `${inst.shortName} ${spec.role}`,
            role: spec.role,
            institutionId: university.id,
            clerkOrgId: inst.clerkOrgId,
            clerkOrgRole: spec.clerkRole,
            onboarded: true,
            year: 1,
            period: 'Semester 1',
          },
        });
      }
    }

    console.log('Seeded 2 test institutions × 5 roles (10 test accounts) on localhost database.');
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, '/').endsWith('prisma/seed-test-roles.ts');

if (isDirectExecution) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
