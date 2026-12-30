'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  CheckCircle2,
  Clock,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  WifiOff,
} from 'lucide-react';
import {
  getDueCards,
  isCardDue,
  scheduleFlashcardReview,
  type ReviewQuality,
} from '@/lib/study/spaced-repetition';
import {
  enqueueOfflineReview,
  loadCachedFlashcards,
  loadQueuedReviews,
  saveCachedFlashcards,
  saveQueuedReviews,
} from '@/lib/study/offline-flashcards';

export interface ClientFlashcard {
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

const RATING_OPTIONS: Array<{
  label: string;
  hint: string;
  quality: ReviewQuality;
  classes: string;
}> = [
  {
    label: 'Again',
    hint: 'Review tomorrow',
    quality: 1,
    classes: 'border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20',
  },
  {
    label: 'Hard',
    hint: 'Short interval',
    quality: 3,
    classes: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20',
  },
  {
    label: 'Good',
    hint: 'Normal pace',
    quality: 4,
    classes: 'border-primary/40 bg-primary/10 text-primary hover:bg-primary/20',
  },
  {
    label: 'Easy',
    hint: 'Long interval',
    quality: 5,
    classes: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20',
  },
];

function formatNextReview(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  if (diffMs <= 0) return 'Due now';
  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return days === 1 ? 'Due in 1 day' : `Due in ${days} days`;
}

function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getIsOfflineSnapshot(): boolean {
  return !navigator.onLine;
}

function getServerIsOfflineSnapshot(): boolean {
  return false;
}

export function FlashcardsClient({
  userId,
  initialCards,
  migrationPending = false,
}: {
  userId: string;
  initialCards: ClientFlashcard[];
  migrationPending?: boolean;
}) {
  const [cards, setCards] = useState<ClientFlashcard[]>(initialCards);
  const [showAnswer, setShowAnswer] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [error, setError] = useState<string | null>(null);
  const isOffline = useSyncExternalStore(
    subscribeOnlineStatus,
    getIsOfflineSnapshot,
    getServerIsOfflineSnapshot,
  );
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  // Create form state
  const [topic, setTopic] = useState('');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const syncQueuedReviews = useCallback(async () => {
    const queue = loadQueuedReviews(userId);
    if (queue.length === 0) {
      setQueuedCount(0);
      return;
    }

    setSyncing(true);
    const remaining = [...queue];
    try {
      while (remaining.length > 0) {
        const next = remaining[0];
        const res = await fetch(`/api/flashcards/${next.cardId}/review`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ quality: next.quality }),
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.card) {
            setCards((prev) =>
              prev.map((c) => (c.id === next.cardId ? { ...c, ...data.card } : c)),
            );
          }
          remaining.shift();
        } else if (res.status === 404 || res.status === 400) {
          // Drop permanently invalid or deleted cards from the queue.
          remaining.shift();
        } else {
          break;
        }
      }
    } catch {
      // Still offline — keep remaining items queued.
    } finally {
      saveQueuedReviews(userId, remaining);
      setQueuedCount(remaining.length);
      setSyncing(false);
    }
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    const existingQueue = loadQueuedReviews(userId);

    if (initialCards.length > 0) {
      saveCachedFlashcards(userId, initialCards);
    }

    void Promise.resolve().then(() => {
      if (cancelled) return;
      setQueuedCount(existingQueue.length);
      if (initialCards.length === 0 && migrationPending) {
        const cached = loadCachedFlashcards(userId);
        if (cached.length > 0) setCards(cached);
      }
      if (existingQueue.length > 0 && navigator.onLine) {
        void syncQueuedReviews();
      }
    });

    const handleOnline = () => {
      void syncQueuedReviews();
    };

    window.addEventListener('online', handleOnline);

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, [userId, initialCards, migrationPending, syncQueuedReviews]);

  useEffect(() => {
    saveCachedFlashcards(userId, cards);
  }, [userId, cards]);

  const dueCards = useMemo(() => getDueCards(cards) as ClientFlashcard[], [cards]);
  const activeCard = dueCards[0] ?? null;

  const topics = useMemo(() => {
    const unique = Array.from(new Set(cards.map((c) => c.topic))).sort();
    return ['All', ...unique];
  }, [cards]);

  const filteredCards = useMemo(() => {
    if (topicFilter === 'All') return cards;
    return cards.filter((c) => c.topic === topicFilter);
  }, [cards, topicFilter]);

  const masteredCount = useMemo(
    () => cards.filter((c) => c.intervalDays >= 6).length,
    [cards],
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!topic.trim() || !front.trim() || !back.trim()) {
      setError('Please fill in topic, front question, and back answer.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          front: front.trim(),
          back: back.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not create flashcard.');
        return;
      }
      setCards((prev) => [data.card, ...prev]);
      setTopic('');
      setFront('');
      setBack('');
    } catch {
      setError('Network error while creating flashcard.');
    } finally {
      setCreating(false);
    }
  }

  function applyLocalReview(cardId: string, quality: ReviewQuality) {
    setCards((prev) =>
      prev.map((c) => {
        if (c.id !== cardId) return c;
        const next = scheduleFlashcardReview(c, quality);
        return { ...c, ...next };
      }),
    );
    const updatedQueue = enqueueOfflineReview(userId, {
      cardId,
      quality,
      queuedAt: new Date().toISOString(),
    });
    setQueuedCount(updatedQueue.length);
    setShowAnswer(false);
  }

  async function handleReview(cardId: string, quality: ReviewQuality) {
    setError(null);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      applyLocalReview(cardId, quality);
      return;
    }

    setReviewingId(cardId);
    try {
      const res = await fetch(`/api/flashcards/${cardId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quality }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not save review.');
        return;
      }
      setCards((prev) =>
        prev.map((c) => (c.id === cardId ? { ...c, ...data.card } : c)),
      );
      setShowAnswer(false);
    } catch {
      // Save review locally so offline study continues smoothly during signal drops.
      applyLocalReview(cardId, quality);
    } finally {
      setReviewingId(null);
    }
  }

  async function handleDelete(cardId: string) {
    setError(null);
    setDeletingId(cardId);
    try {
      const res = await fetch(`/api/flashcards/${cardId}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? 'Could not delete flashcard.');
        return;
      }
      setCards((prev) => prev.filter((c) => c.id !== cardId));
      if (activeCard?.id === cardId) setShowAnswer(false);
    } catch {
      setError('Network error while deleting flashcard.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Revision Flashcards
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Practice weak topics using spaced repetition (SM-2) — cached locally for offline revision.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(isOffline || queuedCount > 0) && (
            <button
              type="button"
              disabled={syncing || isOffline}
              onClick={() => void syncQueuedReviews()}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300 disabled:opacity-80"
            >
              {syncing ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isOffline
                ? `Offline${queuedCount > 0 ? ` · ${queuedCount} queued` : ''}`
                : syncing
                  ? 'Syncing reviews…'
                  : `Sync ${queuedCount} queued`}
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            {dueCards.length} due now
          </span>
        </div>
      </div>

      {migrationPending && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          Flashcard storage is awaiting database migration (`prisma migrate deploy`). Once applied, your saved cards will appear here.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Summary counters */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Total cards</p>
          <p className="mt-1 text-2xl font-bold text-foreground">{cards.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Due for review</p>
          <p className="mt-1 text-2xl font-bold text-primary">{dueCards.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Mastered (6d+ interval)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {masteredCount}
          </p>
        </div>
      </div>

      {/* Review session */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">Due for Review</h2>
          {activeCard && (
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              {activeCard.topic}
            </span>
          )}
        </div>

        {activeCard ? (
          <div className="mt-5 space-y-5">
            <div className="rounded-xl border border-border bg-background p-5 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Question
              </p>
              <p className="mt-2 whitespace-pre-wrap text-base font-medium leading-relaxed text-foreground">
                {activeCard.front}
              </p>

              {showAnswer && (
                <div className="mt-5 border-t border-border pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Answer
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                    {activeCard.back}
                  </p>
                </div>
              )}
            </div>

            {!showAnswer ? (
              <button
                type="button"
                onClick={() => setShowAnswer(true)}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 sm:w-auto"
              >
                Show Answer
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  How well did you recall this?
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {RATING_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      disabled={reviewingId === activeCard.id}
                      onClick={() => handleReview(activeCard.id, opt.quality)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition disabled:opacity-50 ${opt.classes}`}
                    >
                      <span className="block text-sm font-semibold">{opt.label}</span>
                      <span className="block text-[11px] opacity-80">{opt.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-10 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-foreground">
              {cards.length === 0 ? 'No flashcards yet' : 'All caught up for today!'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {cards.length === 0
                ? 'Create your first card below from a quiz question or lecture topic.'
                : 'Great work — come back when your next cards are due.'}
            </p>
          </div>
        )}
      </section>

      {/* Create card form */}
      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Add a Flashcard</h2>
        </div>

        <form onSubmit={handleCreate} className="mt-4 space-y-4">
          <div>
            <label htmlFor="fc-topic" className="block text-xs font-medium text-foreground">
              Topic
            </label>
            <input
              id="fc-topic"
              type="text"
              maxLength={160}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Thermodynamics, SQL Joins, Cell Division"
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="fc-front" className="block text-xs font-medium text-foreground">
                Front (Question / Prompt)
              </label>
              <textarea
                id="fc-front"
                rows={3}
                maxLength={1000}
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder="State the First Law of Thermodynamics."
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <label htmlFor="fc-back" className="block text-xs font-medium text-foreground">
                Back (Answer / Key Point)
              </label>
              <textarea
                id="fc-back"
                rows={3}
                maxLength={2000}
                value={back}
                onChange={(e) => setBack(e.target.value)}
                placeholder="Energy cannot be created or destroyed, only transformed."
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {creating ? 'Saving…' : 'Save Flashcard'}
          </button>
        </form>
      </section>

      {/* Deck list */}
      {cards.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-foreground">
              Your Cards ({filteredCards.length})
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {topics.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopicFilter(t)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    topicFilter === t
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 divide-y divide-border">
            {filteredCards.map((card) => {
              const due = isCardDue(card);
              return (
                <div
                  key={card.id}
                  className="flex items-start justify-between gap-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {card.topic}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                          due ? 'text-primary' : 'text-muted-foreground'
                        }`}
                      >
                        {due ? (
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Clock className="h-3 w-3" aria-hidden="true" />
                        )}
                        {formatNextReview(card.nextReviewAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-foreground">{card.front}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{card.back}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete flashcard ${card.front}`}
                    disabled={deletingId === card.id}
                    onClick={() => handleDelete(card.id)}
                    className="shrink-0 rounded-lg p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
