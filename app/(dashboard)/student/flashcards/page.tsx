export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { FlashcardsClient, type ClientFlashcard } from './FlashcardsClient';

export default async function StudentFlashcardsPage() {
  const auth = await requireAuth(['STUDENT']);

  let cards: ClientFlashcard[] = [];
  let migrationPending = false;

  try {
    const rows = await prisma.flashcard.findMany({
      where: { userId: auth.userId },
      orderBy: [{ nextReviewAt: 'asc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        topic: true,
        front: true,
        back: true,
        easeFactor: true,
        intervalDays: true,
        repetitions: true,
        nextReviewAt: true,
        createdAt: true,
      },
    });
    cards = rows.map((row) => ({
      ...row,
      nextReviewAt: row.nextReviewAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    }));
  } catch (err) {
    console.error('[StudentFlashcardsPage] Failed to load flashcards:', err);
    migrationPending = true;
  }

  return (
    <FlashcardsClient
      userId={auth.userId}
      initialCards={cards}
      migrationPending={migrationPending}
    />
  );
}
