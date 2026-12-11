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

/**
 * Clerk Development instance (`ins_3GOp1PsbkrPLRUl30Q1HOiX2ado`) test user IDs
 * for Test Alpha University (primary E2E role accounts).
 */
export const DEV_CLERK_ROLE_USERS: Record<Role, { clerkId: string; email: string; username: string }> = {
  SUPER_ADMIN: {
    clerkId: 'user_3NK8TnjDZ43nKRtB3OuGARZuGU4',
    email: 'e2e-super-admin+clerk_test@example.com',
    username: 'e2e_super_admin',
  },
  ADMIN: {
    clerkId: 'user_3NK8Tv4JA7MncNKJhRpSifYeIqh',
    email: 'e2e-admin+clerk_test@example.com',
    username: 'e2e_admin',
  },
  LECTURER: {
    clerkId: 'user_3NK8TzeACiAb3olFCi9DvPAqAnO',
    email: 'e2e-lecturer+clerk_test@example.com',
    username: 'e2e_lecturer',
  },
  TUTOR: {
    clerkId: 'user_3NK8UDdyUJGUb5lHJ91kfZTrcwT',
    email: 'e2e-tutor+clerk_test@example.com',
    username: 'e2e_tutor',
  },
  STUDENT: {
    clerkId: 'user_3NK8UIkJXOmvcxiF1DPR76kFE9G',
    email: 'e2e-student+clerk_test@example.com',
    username: 'e2e_student',
  },
};

const TEST_INSTITUTIONS = [
  {
    id: 'test-inst-alpha',
    slug: 'test-alpha-university',
    name: 'Test Alpha University',
    shortName: 'TAU',
    city: 'Lusaka',
    clerkOrgId: 'org_test_alpha_local',
    programmeId: 'test-prog-alpha',
    courseId: 'test-course-alpha',
    assessmentId: 'test-assessment-alpha',
    useDevClerkUsers: true,
  },
  {
    id: 'test-inst-beta',
    slug: 'test-beta-university',
    name: 'Test Beta University',
    shortName: 'TBU',
    city: 'Kabwe',
    clerkOrgId: 'org_test_beta_local',
    programmeId: 'test-prog-beta',
    courseId: 'test-course-beta',
    assessmentId: 'test-assessment-beta',
    useDevClerkUsers: false,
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
      let adminClerkId = '';

      for (const spec of TEST_ROLES) {
        const devUser = inst.useDevClerkUsers ? DEV_CLERK_ROLE_USERS[spec.role] : null;
        const clerkId = devUser ? devUser.clerkId : `user_test_${inst.shortName.toLowerCase()}_${spec.slug}`;
        const email = devUser ? devUser.email : `${spec.slug}@${inst.slug}.local.test`;
        const username = devUser ? devUser.username : `${inst.shortName.toLowerCase()}_${spec.slug.replace('-', '_')}`;

        if (spec.role === 'ADMIN') {
          adminClerkId = clerkId;
        }

        const isSuperAdmin = spec.role === 'SUPER_ADMIN';
        await prisma.user.upsert({
          where: { clerkId },
          update: {
            email,
            username,
            role: spec.role,
            institutionId: isSuperAdmin ? null : university.id,
            clerkOrgId: isSuperAdmin ? null : inst.clerkOrgId,
            clerkOrgRole: isSuperAdmin ? null : spec.clerkRole,
            onboarded: true,
            year: isSuperAdmin ? null : 1,
            period: isSuperAdmin ? null : 'Semester 1',
          },
          create: {
            clerkId,
            email,
            username,
            firstName: inst.shortName,
            lastName: spec.role,
            name: `${inst.shortName} ${spec.role}`,
            role: spec.role,
            institutionId: isSuperAdmin ? null : university.id,
            clerkOrgId: isSuperAdmin ? null : inst.clerkOrgId,
            clerkOrgRole: isSuperAdmin ? null : spec.clerkRole,
            onboarded: true,
            year: isSuperAdmin ? null : 1,
            period: isSuperAdmin ? null : 'Semester 1',
          },
        });
      }

      // Seed one Programme, one Course, and one Assessment per institution for cross-tenant E2E tests
      await prisma.programme.upsert({
        where: { id: inst.programmeId },
        update: {
          name: `${inst.shortName} Computer Science`,
          code: `${inst.shortName}-CS`,
          institutionId: university.id,
        },
        create: {
          id: inst.programmeId,
          name: `${inst.shortName} Computer Science`,
          code: `${inst.shortName}-CS`,
          institutionId: university.id,
        },
      });

      await prisma.course.upsert({
        where: { id: inst.courseId },
        update: {
          title: `${inst.shortName} Intro to CS`,
          code: `${inst.shortName}101`,
          programmeId: inst.programmeId,
          year: 1,
          period: 'Semester 1',
          isPublished: true,
        },
        create: {
          id: inst.courseId,
          title: `${inst.shortName} Intro to CS`,
          code: `${inst.shortName}101`,
          programmeId: inst.programmeId,
          year: 1,
          period: 'Semester 1',
          isPublished: true,
          createdBy: adminClerkId,
        },
      });

      await prisma.assessment.upsert({
        where: { id: inst.assessmentId },
        update: {
          title: `${inst.shortName} Midterm Assessment`,
          courseId: inst.courseId,
          isPublished: true,
        },
        create: {
          id: inst.assessmentId,
          title: `${inst.shortName} Midterm Assessment`,
          type: 'QUIZ',
          mode: 'NATIVE',
          courseId: inst.courseId,
          isPublished: true,
          createdBy: adminClerkId,
        },
      });
    }

    console.log('Seeded 2 test institutions × 5 roles + programmes/courses/assessments on localhost database.');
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
