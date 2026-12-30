// scripts/seed-open-textbooks.ts
// Idempotent seed script for curated OpenStax & Open Textbook Library textbooks.
// Usage: npx tsx scripts/seed-open-textbooks.ts
import { prisma } from '@/lib/prisma';
import { CURATED_OPEN_TEXTBOOKS } from '@/lib/open-textbooks';

async function main() {
  let created = 0;
  let updated = 0;

  for (const book of CURATED_OPEN_TEXTBOOKS) {
    const existing = await prisma.book.findUnique({
      where: {
        source_sourceId: {
          source: book.source,
          sourceId: book.sourceId,
        },
      },
      select: { id: true },
    });

    await prisma.book.upsert({
      where: {
        source_sourceId: {
          source: book.source,
          sourceId: book.sourceId,
        },
      },
      create: {
        source: book.source,
        sourceId: book.sourceId,
        title: book.title,
        authors: book.authors,
        subjects: book.subject,
        publishYear: book.publishYear,
        description: book.description,
        language: 'en',
        license: book.license,
        attribution: book.attribution,
        readUrl: book.readUrl,
        downloadPdfUrl: book.downloadPdfUrl,
        isCurated: true,
        isHidden: false,
      },
      update: {
        title: book.title,
        authors: book.authors,
        subjects: book.subject,
        publishYear: book.publishYear,
        description: book.description,
        license: book.license,
        attribution: book.attribution,
        readUrl: book.readUrl,
        downloadPdfUrl: book.downloadPdfUrl,
        isCurated: true,
      },
    });

    if (existing) updated++;
    else created++;
  }

  console.log(`Seeded open textbooks: created=${created}, updated=${updated}`);
}

main()
  .catch((err) => {
    console.error('Failed to seed open textbooks:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
