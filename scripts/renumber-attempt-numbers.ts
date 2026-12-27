/**
 * Renumber AssessmentAttempt.attemptNumber sequentially per (assessmentId, userId)
 * ordered by startedAt ASC, id ASC.
 *
 * Usage (dry-run / preview by default):
 *   npx tsx scripts/renumber-attempt-numbers.ts
 *
 * Apply changes (only after reviewing preview and taking a DB backup):
 *   npx tsx scripts/renumber-attempt-numbers.ts --apply
 */
import 'dotenv/config';
import { prisma } from '@/lib/prisma';

const apply = process.argv.includes('--apply');

async function main() {
  const attempts = await prisma.assessmentAttempt.findMany({
    select: {
      id: true,
      assessmentId: true,
      userId: true,
      attemptNumber: true,
      startedAt: true,
    },
    orderBy: [
      { assessmentId: 'asc' },
      { userId: 'asc' },
      { startedAt: 'asc' },
      { id: 'asc' },
    ],
  });

  const groups = new Map<string, typeof attempts>();
  for (const attempt of attempts) {
    const key = `${attempt.assessmentId}::${attempt.userId}`;
    const list = groups.get(key) ?? [];
    list.push(attempt);
    groups.set(key, list);
  }

  let duplicateGroups = 0;
  let duplicateRows = 0;
  const updates: { id: string; from: number; to: number }[] = [];

  for (const [, list] of groups) {
    const seen = new Set<number>();
    let hasDuplicate = false;

    for (let i = 0; i < list.length; i += 1) {
      const attempt = list[i];
      const expected = i + 1;
      if (seen.has(attempt.attemptNumber)) {
        hasDuplicate = true;
        duplicateRows += 1;
      }
      seen.add(attempt.attemptNumber);

      if (attempt.attemptNumber !== expected) {
        updates.push({ id: attempt.id, from: attempt.attemptNumber, to: expected });
      }
    }

    if (hasDuplicate) duplicateGroups += 1;
  }

  console.log(`mode=${apply ? 'APPLY' : 'DRY_RUN'}`);
  console.log(`attempts_scanned=${attempts.length}`);
  console.log(`student_assessment_groups=${groups.size}`);
  console.log(`duplicate_groups=${duplicateGroups}`);
  console.log(`duplicate_rows=${duplicateRows}`);
  console.log(`rows_to_renumber=${updates.length}`);

  if (!apply || updates.length === 0) {
    return;
  }

  await prisma.$transaction(
    updates.map((u) =>
      prisma.assessmentAttempt.update({
        where: { id: u.id },
        data: { attemptNumber: u.to },
      })
    )
  );

  console.log(`rows_updated=${updates.length}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
