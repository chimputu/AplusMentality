'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Layers, Loader2 } from 'lucide-react';

interface SaveFlashcardButtonProps {
  topic: string;
  front: string;
  back: string;
}

export function SaveFlashcardButton({ topic, front, back }: SaveFlashcardButtonProps) {
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSave() {
    if (status === 'saving' || status === 'saved') return;
    setStatus('saving');
    setErrorMessage(null);

    try {
      const res = await fetch('/api/flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim().slice(0, 160) || 'Revision',
          front: front.trim().slice(0, 1000),
          back: back.trim().slice(0, 2000),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus('error');
        setErrorMessage(typeof data.error === 'string' ? data.error : 'Could not save flashcard.');
        return;
      }
      setStatus('saved');
    } catch {
      setStatus('error');
      setErrorMessage('Network error. Please try again.');
    }
  }

  if (status === 'saved') {
    return (
      <div className="inline-flex flex-wrap items-center gap-2 pt-1 text-xs">
        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2.5 py-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Saved to Flashcards
        </span>
        <Link
          href="/student/flashcards"
          className="font-medium text-primary hover:underline"
        >
          Review deck
        </Link>
      </div>
    );
  }

  return (
    <div className="pt-1 space-y-1">
      <button
        type="button"
        onClick={handleSave}
        disabled={status === 'saving'}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/40 hover:bg-muted disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {status === 'saving' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
        ) : (
          <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        )}
        {status === 'saving' ? 'Saving…' : 'Save as flashcard'}
      </button>
      {status === 'error' && errorMessage && (
        <p role="alert" className="text-xs text-destructive">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
