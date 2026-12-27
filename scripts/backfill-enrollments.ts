/**
 * Safe, idempotent Enrollment backfill script.
 *
 * Usage:
 *   npx tsx scripts/backfill-enrollments.ts          # dry-run (default, no DB writes)
 *   npx tsx scripts/backfill-enrollments.ts --apply  # creates missing ACTIVE enrollments
 *
 * Guarantees:
 * - Only creates Enrollment rows where none exist (`skipDuplicates: true`).
 * - Never overwrites existing CARRIED, COMPLETED, or DROPPED enrollments.
 * - Strictly scoped to courses in each student's own institution.
 */
import { prisma } from '@/lib/prisma';

async function main() {
  const apply = process.argv.includes('--apply');
  console.log(`[backfill-enrollments] mode=${apply ? 'APPLY' : 'DRY_RUN'}`);

  const students = await prisma.user.findMany({
    where: {
      role: 'STUDENT',
      institutionId: { not: null },
      programmeId: { not: null },
    },
    select: {
      clerkId: true,
      institutionId: true,
      programmeId: true,
      year: true,
      period: true,
    },
  });

  const rows: Array<{
    courseId: string;
    userId: string;
    status: 'ACTIVE';
    source: 'BACKFILL';
  }> = [];

  for (const student of students) {
    if (!student.institutionId || !student.programmeId) continue;

    const matchingCourses = await prisma.course.findMany({
      where: {
        isPublished: true,
        programmeId: student.programmeId,
        programme: { institutionId: student.institutionId },
        ...(student.year !== null && student.year !== undefined ? { year: student.year } : {}),
        ...(student.period !== null && student.period !== undefined ? { period: student.period } : {}),
      },
      select: { id: true },
    });

    for (const course of matchingCourses) {
      rows.push({
        courseId: course.id,
        userId: student.clerkId,
        status: 'ACTIVE',
        source: 'BACKFILL',
      });
    }
  }

  console.log(`[backfill-enrollments] students_scanned=${students.length} candidate_enrollments=${rows.length}`);

  if (!apply) {
    console.log('[backfill-enrollments] dry-run complete — re-run with --apply to write missing rows.');
    return;
  }

  const chunkSize = 500;
  let createdCount = 0;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const res = await prisma.enrollment.createMany({
      data: chunk,
      skipDuplicates: true,
    });
    createdCount += res.count;
  }

  console.log(`[backfill-enrollments] created=${createdCount} skipped_existing=${rows.length - createdCount}`);
}

main()
  .catch((err) => {
    console.error('[backfill-enrollments] FAILED:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
