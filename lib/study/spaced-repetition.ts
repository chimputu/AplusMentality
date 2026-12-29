// lib/study/spaced-repetition.ts
// Lightweight SM-2 spaced-repetition scheduler for student revision flashcards.

export type ReviewQuality = 0 | 1 | 2 | 3 | 4 | 5;

export interface FlashcardSchedule {
  id: string;
  topic: string;
  front: string;
  back: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string; // ISO timestamp
}

const DEFAULT_EASE_FACTOR = 2.5;
const MIN_EASE_FACTOR = 1.3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function createFlashcardSchedule(
  input: Pick<FlashcardSchedule, 'id' | 'topic' | 'front' | 'back'>,
  now: Date = new Date(),
): FlashcardSchedule {
  return {
    ...input,
    easeFactor: DEFAULT_EASE_FACTOR,
    intervalDays: 0,
    repetitions: 0,
    nextReviewAt: now.toISOString(),
  };
}

/**
 * Computes the next SM-2 review interval given a recall quality score (0..5):
 * - 0..2: forgotten -> reset repetitions and review again tomorrow (interval 1 day)
 * - 3..5: recalled  -> expand interval (1 -> 6 -> round(prev * easeFactor))
 */
export function scheduleFlashcardReview(
  card: FlashcardSchedule,
  quality: ReviewQuality,
  now: Date = new Date(),
): FlashcardSchedule {
  let { easeFactor, intervalDays, repetitions } = card;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor));
    }
    repetitions += 1;
  }

  const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  easeFactor = Math.max(MIN_EASE_FACTOR, Number((easeFactor + delta).toFixed(2)));

  return {
    ...card,
    easeFactor,
    intervalDays,
    repetitions,
    nextReviewAt: new Date(now.getTime() + intervalDays * MS_PER_DAY).toISOString(),
  };
}

export function isCardDue(card: FlashcardSchedule, now: Date = new Date()): boolean {
  return new Date(card.nextReviewAt).getTime() <= now.getTime();
}

export function getDueCards(
  cards: ReadonlyArray<FlashcardSchedule>,
  now: Date = new Date(),
): FlashcardSchedule[] {
  return cards
    .filter((card) => isCardDue(card, now))
    .sort((a, b) => new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime());
}
