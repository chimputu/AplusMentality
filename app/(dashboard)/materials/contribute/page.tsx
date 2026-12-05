export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getMaterialDailyQuota } from '@/lib/materials/quota';
import { UploadForm } from '@/components/materials/UploadForm';

const ALLOWED_ROLES = ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'];

export default async function ContributeMaterialsPage({
  searchParams,
}: {
  searchParams: Promise<{ replace?: string | string[] }>;
}) {
  const { role, user } = await requireAuth(ALLOWED_ROLES);
  if (role === 'STUDENT' && !user.onboarded && !(user.institutionId && user.programmeId && user.year)) {
    redirect('/onboarding');
  }

  const institutionAvailable = role === 'SUPER_ADMIN' || Boolean(user.institutionId);
  const quota = getMaterialDailyQuota(role);
  const search = await searchParams;
  const replaceId = typeof search.replace === 'string' ? search.replace : null;
  let initialMaterial: {
    id: string;
    title: string;
    description: string | null;
    type: string;
    visibility: string;
    courseId: string | null;
    programmeId: string | null;
    year: number | null;
    week: number | null;
    tags: string[];
    selectedStudentIds: string[];
  } | null = null;

  if (replaceId && (role === 'SUPER_ADMIN' || user.institutionId)) {
    const material = await prisma.material.findFirst({
      where: {
        id: replaceId,
        uploaderId: user.clerkId,
        institutionId: role === 'SUPER_ADMIN' ? null : user.institutionId,
        status: 'PENDING_REVIEW',
        deletedAt: null,
        type: { not: 'EXTERNAL_LINK' },
      },
      select: {
        id: true,
        title: true,
        description: true,
        type: true,
        visibility: true,
        courseId: true,
        programmeId: true,
        year: true,
        week: true,
        tags: { select: { tag: { select: { name: true } } } },
        selectedStudents: { select: { studentId: true } },
      },
    });
    if (material) {
      initialMaterial = {
        ...material,
        tags: material.tags.map(({ tag }) => tag.name),
        selectedStudentIds: material.selectedStudents.map(({ studentId }) => studentId),
      };
    }
  }
  const courseSelect = { id: true, code: true, title: true, programmeId: true } as const;
  let courses: Array<{ id: string; code: string; title: string; programmeId: string | null }> = [];
  let programmes: Array<{ id: string; name: string }> = [];

  if (user.institutionId) {
    if (role === 'STUDENT') {
      courses = await prisma.course.findMany({
        where: {
          isPublished: true,
          programme: { institutionId: user.institutionId },
          enrollments: { some: { userId: user.clerkId } },
        },
        select: courseSelect,
        orderBy: { code: 'asc' },
        take: 200,
      });
    } else if (role === 'LECTURER') {
      courses = await prisma.course.findMany({
        where: { isPublished: true, createdBy: user.clerkId, programme: { institutionId: user.institutionId } },
        select: courseSelect,
        orderBy: { code: 'asc' },
        take: 200,
      });
    } else if (role === 'TUTOR') {
      const tutor = await prisma.tutor.findFirst({
        where: { userId: user.id, institutionId: user.institutionId, isActive: true },
        select: {
          primaryCourses: { select: { id: true } },
          specialties: { select: { courseId: true } },
        },
      });
      const courseIds = [...new Set([
        ...(tutor?.primaryCourses.map((course) => course.id) ?? []),
        ...(tutor?.specialties.map((specialty) => specialty.courseId).filter((id): id is string => Boolean(id)) ?? []),
      ])];
      if (courseIds.length) {
        courses = await prisma.course.findMany({
          where: { id: { in: courseIds }, isPublished: true, programme: { institutionId: user.institutionId } },
          select: courseSelect,
          orderBy: { code: 'asc' },
          take: 200,
        });
      }
    } else if (role === 'ADMIN') {
      courses = await prisma.course.findMany({
        where: { isPublished: true, programme: { institutionId: user.institutionId } },
        select: courseSelect,
        orderBy: { code: 'asc' },
        take: 200,
      });
      programmes = await prisma.programme.findMany({
        where: { institutionId: user.institutionId },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      });
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">Learning library</p>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 sm:text-3xl">Contribute materials</h1>
            <p className="mt-2 max-w-3xl text-sm text-gray-600 dark:text-gray-400">
              Upload course resources directly to private storage. Your submission stays in review until the file passes security scanning.
            </p>
          </div>
          <Link href="/materials/my-uploads" className="inline-flex min-h-11 items-center rounded-lg border border-blue-300 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 dark:hover:bg-blue-950/30">
            My uploads
          </Link>
        </div>
      </header>

      {!institutionAvailable && (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
          Uploading is unavailable because your account has no institution scope. Contact your institution administrator.
        </p>
      )}
      {replaceId && !initialMaterial && (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
          This pending material cannot be replaced from your current account.
        </p>
      )}
      {role !== 'SUPER_ADMIN' && ['STUDENT', 'TUTOR', 'LECTURER'].includes(role) && courses.length === 0 && institutionAvailable && (
        <p className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
          No authorized course is available for your account. Course access is checked again by the upload service.
        </p>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
        <UploadForm
          role={role}
          courses={courses}
          programmes={programmes}
          maxFileBytes={quota.maxFileBytes}
          maxDailyFiles={quota.maxDailyFiles}
          institutionAvailable={institutionAvailable}
          initialMaterial={initialMaterial}
        />
      </div>
    </main>
  );
}