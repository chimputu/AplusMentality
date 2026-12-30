// lib/study/offline-flashcards.ts
// Shared-device-safe local caching and queued review sync for student flashcards.
// Every key is scoped by userId, and clearAllOfflineFlashcards() removes all
// cached flashcard keys on sign-out.

import type { ReviewQuality } from '@/lib/study/spaced-repetition';

export interface CachedFlashcard {
  id: string;
  topic: string;
  front: string;
  back: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string;
  createdAt: string;
}

export interface QueuedFlashcardReview {
  cardId: string;
  quality: ReviewQuality;
  queuedAt: string;
}

const CACHE_PREFIX = 'aplus_flashcards_cache_v1:';
const QUEUE_PREFIX = 'aplus_flashcards_queue_v1:';

function cacheKey(userId: string): string {
  return `${CACHE_PREFIX}${userId}`;
}

function queueKey(userId: string): string {
  return `${QUEUE_PREFIX}${userId}`;
}

export function loadCachedFlashcards(userId: string): CachedFlashcard[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = window.localStorage.getItem(cacheKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CachedFlashcard[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedFlashcards(userId: string, cards: ReadonlyArray<CachedFlashcard>): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(cacheKey(userId), JSON.stringify(cards));
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

export function loadQueuedReviews(userId: string): QueuedFlashcardReview[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = window.localStorage.getItem(queueKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedFlashcardReview[]) : [];
  } catch {
    return [];
  }
}

export function saveQueuedReviews(userId: string, queue: ReadonlyArray<QueuedFlashcardReview>): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    if (queue.length === 0) {
      window.localStorage.removeItem(queueKey(userId));
    } else {
      window.localStorage.setItem(queueKey(userId), JSON.stringify(queue));
    }
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

export function enqueueOfflineReview(
  userId: string,
  review: QueuedFlashcardReview,
): QueuedFlashcardReview[] {
  const existing = loadQueuedReviews(userId);
  const next = [...existing, review];
  saveQueuedReviews(userId, next);
  return next;
}

export function clearAllOfflineFlashcards(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && (key.startsWith(CACHE_PREFIX) || key.startsWith(QUEUE_PREFIX))) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors during sign-out cleanup.
  }
}
