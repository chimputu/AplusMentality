// app/(dashboard)/student/books/page.tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { BookOpen, BookMarked, GraduationCap, Search } from 'lucide-react';
import BookSearchBar from '@/components/books/BookSearchBar';
import BookGrid from '@/components/books/BookGrid';
import TextbooksTab from '@/components/books/TextbooksTab';
import { type Book } from '@/components/books/BookCard';
import { toast } from 'sonner';

const FEATURED = [
  'computer science',
  'mathematics',
  'physics',
  'chemistry',
  'biology',
  'programming',
  'algorithms',
  'calculus',
  'english literature',
];

export default function StudentBooksPage() {
  const [activeTab, setActiveTab] = useState<'textbooks' | 'search'>('textbooks');
  const [query, setQuery] = useState('');
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  // Load user's saved book IDs (so we can show "Saved" badge)
  useEffect(() => {
    fetch('/api/books/saved')
      .then((r) => (r.ok ? r.json() : { books: [] as unknown[] }))
      .then((data) => {
        const ids = new Set<string>(
          (data.books || []).map(
            (b: { source: string; sourceId: string }) => `${b.source}_${b.sourceId}`
          )
        );
        setSavedIds(ids);
      })
      .catch(() => {});
  }, []);

  // Search whenever query changes
  useEffect(() => {
    if (query.length < 2) {
      queueMicrotask(() => { void setBooks([]); });
      queueMicrotask(() => setError(null));
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        setLoading(true);
        setError(null);
      }
    });

    fetch(`/api/books/search?q=${encodeURIComponent(query)}`)
      .then((r) => {
        if (!r.ok) throw new Error('Search failed');
        return r.json();
      })
      .then((data) => {
        if (!cancelled) setBooks(data.results || []);
      })
      .catch((err) => {
        if (!cancelled) {
          setError('Could not load books. Please try again.');
          console.error(err);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query]);

  const handleSave = useCallback(async (book: Book) => {
    try {
      const res = await fetch('/api/books/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(book),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to save');
      }

      setSavedIds((prev) => {
        const next = new Set(prev);
        next.add(`${book.source}_${book.sourceId}`);
        return next;
      });
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : String(err)) || 'Failed to save book');
    }
  }, []);

  const markSaved = useCallback((key: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  const showFeatured = query.length < 2;

  return (
    <div className="max-w-wide mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-foreground flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            Book Library
          </h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">
            Free, legal university textbooks from OpenStax &amp; Open Textbook Library, plus Project Gutenberg and Open Library.
          </p>
        </div>
        <Link
          href="/student/books/saved"
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 bg-primary-light dark:bg-info-bg hover:bg-info-bg dark:hover:bg-blue-900/50 text-primary px-3.5 py-1.5 rounded-lg text-xs font-medium transition"
        >
          <BookMarked className="w-4 h-4" />
          My Library
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg border border-border bg-muted/50 p-1 w-full sm:w-fit" role="tablist" aria-label="Book library tabs">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'textbooks'}
          onClick={() => setActiveTab('textbooks')}
          className={`flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition ${
            activeTab === 'textbooks'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Textbooks
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'search'}
          onClick={() => setActiveTab('search')}
          className={`flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition ${
            activeTab === 'search'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Gutenberg &amp; Open Library
        </button>
      </div>

      {activeTab === 'textbooks' ? (
        <TextbooksTab savedIds={savedIds} onSaved={markSaved} />
      ) : (
        <>
          {/* Search */}
          <BookSearchBar value={query} onChange={setQuery} />

          {/* Content */}
          {showFeatured ? (
            <div className="bg-card rounded-xl border border-border p-5">
              <div className="flex items-center gap-2 mb-3">
                <BookMarked className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-semibold text-foreground">
                  Featured Subjects
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {FEATURED.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setQuery(topic)}
                    className="px-3 py-1.5 text-xs font-medium rounded-full bg-muted hover:bg-info-bg hover:text-primary text-foreground transition"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>
          ) : error ? (
            <div className="text-center py-12 bg-destructive/10 border border-destructive/30 rounded-xl">
              <p className="text-destructive text-sm">{error}</p>
            </div>
          ) : (
            <>
              {!loading && books.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Found {books.length} book{books.length !== 1 ? 's' : ''}
                </p>
              )}
              <BookGrid
                books={books}
                loading={loading}
                onSave={handleSave}
                savedIds={savedIds}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}