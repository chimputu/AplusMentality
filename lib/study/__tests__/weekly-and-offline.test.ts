import { beforeEach, describe, expect, it } from 'vitest';
import { computeStudyStreak } from '@/lib/study/weekly-progress';
import {
  clearAllOfflineFlashcards,
  enqueueOfflineReview,
  loadCachedFlashcards,
  loadQueuedReviews,
  saveCachedFlashcards,
} from '@/lib/study/offline-flashcards';

describe('computeStudyStreak', () => {
  const now = new Date('2026-12-30T10:00:00Z');

  it('returns 0 when there is no activity', () => {
    expect(computeStudyStreak([], now)).toBe(0);
  });

  it('counts consecutive days ending today and deduplicates same-day events', () => {
    const dates = [
      new Date('2026-12-30T08:00:00Z'),
      new Date('2026-12-30T09:00:00Z'),
      new Date('2026-12-29T18:00:00Z'),
      new Date('2026-12-28T07:00:00Z'),
      new Date('2026-12-26T12:00:00Z'), // gap on Dec 27
    ];
    expect(computeStudyStreak(dates, now)).toBe(3);
  });

  it('preserves streak when the latest activity was yesterday', () => {
    const dates = [
      new Date('2026-12-29T20:00:00Z'),
      new Date('2026-12-28T15:00:00Z'),
    ];
    expect(computeStudyStreak(dates, now)).toBe(2);
  });

  it('resets streak to 0 if the last activity was 2+ days ago', () => {
    expect(computeStudyStreak([new Date('2026-12-27T23:59:59Z')], now)).toBe(0);
  });
});

describe('offline-flashcards', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('isolates cached cards and queued reviews per user and clears all on sign-out', () => {
    saveCachedFlashcards('user-a', [
      {
        id: 'fc1',
        topic: 'Physics',
        front: 'F = ?',
        back: 'ma',
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        nextReviewAt: '2026-12-30T00:00:00Z',
        createdAt: '2026-12-29T00:00:00Z',
      },
    ]);
    enqueueOfflineReview('user-a', {
      cardId: 'fc1',
      quality: 4,
      queuedAt: '2026-12-30T09:00:00Z',
    });

    expect(loadCachedFlashcards('user-a')).toHaveLength(1);
    expect(loadCachedFlashcards('user-b')).toHaveLength(0);
    expect(loadQueuedReviews('user-a')).toHaveLength(1);
    expect(loadQueuedReviews('user-b')).toHaveLength(0);

    clearAllOfflineFlashcards();
    expect(loadCachedFlashcards('user-a')).toHaveLength(0);
    expect(loadQueuedReviews('user-a')).toHaveLength(0);
  });
});
