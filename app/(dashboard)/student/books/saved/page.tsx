// app/(dashboard)/student/books/saved/page.tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { BookOpen, ArrowLeft, Search, Trash2 } from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';
import Image from 'next/image';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';

interface SavedBook {
  savedId: string;
  savedAt: string;
  id: string;
  source: 'gutenberg' | 'openlibrary';
  sourceId: string;
  title: string;
  authors: string;
  coverUrl: string | null;
  publishYear: number | null;
  subjects: string | null;
  readUrl: string | null;
  downloadPdfUrl: string | null;
  downloadEpubUrl: string | null;
}

export default function SavedBooksPage() {
  const [books, setBooks] = useState<SavedBook[]>([]);
  const [filtered, setFiltered] = useState<SavedBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = useState<SavedBook | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/books/saved');
      if (!res.ok) {
        if (res.status === 401) {
          setError('Please sign in to view your library');
        } else {
          setError('Failed to load your library');
        }
        return;
      }
      const data = await res.json();
      setBooks(data.books || []);
      setFiltered(data.books || []);
    } catch (err) {
      console.error(err);
      setError('Failed to load your library');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => { void load(); });
  }, [load]);

  // Filter by search
  useEffect(() => {
    if (!search) {
      queueMicrotask(() => { void setFiltered(books); });
      return;
    }
    const q = search.toLowerCase();
    queueMicrotask(() => {
      setFiltered(
        books.filter(
          (b) =>
            b.title.toLowerCase().includes(q) ||
            b.authors.toLowerCase().includes(q) ||
            (b.subjects || '').toLowerCase().includes(q)
        )
      );
    });
  }, [search, books]);

  const handleRemove = async (book: SavedBook) => {
    setRemoving(book.id);
    try {
      const res = await fetch(`/api/books/saved/${book.id}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to remove');
      }

      setBooks((prev) => prev.filter((b) => b.id !== book.id));
      setFiltered((prev) => prev.filter((b) => b.id !== book.id));
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : String(err)) || 'Failed to remove book');
    } finally {
      setRemoving(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-wide mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-48" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] bg-gray-200 dark:bg-gray-700 rounded-xl"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-wide mx-auto text-center py-16">
        <BookOpen className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-lg font-semibold text-foreground">
          {error}
        </h2>
        <Link
          href="/student/books"
          className="inline-block mt-4 text-primary dark:text-primary hover:underline"
        >
          ← Back to Library
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-wide mx-auto space-y-6">
      {/* Back button */}
      <Link
        href="/student/books"
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Library
      </Link>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-primary" />
            My Library
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {books.length} saved book{books.length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Search filter */}
      {books.length > 0 && (
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter your saved books..."
          aria-label="Filter saved books"
        />
      )}

      {/* Empty state */}
      {books.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-xl border border-border">
          <BookOpen className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-semibold text-foreground mb-2">
            No saved books yet
          </h3>
          <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
            Search the library and save resources you want to revisit.
          </p>
          <Link
            href="/student/books"
            className="inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-white px-5 py-2.5 rounded-lg font-medium text-sm transition"
          >
            <Search className="w-4 h-4" />
            Browse Books
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-xl border border-border">
          <p className="text-muted-foreground">
            No books match &quot;{search}&quot;
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filtered.map((book) => {
            const detailUrl = `/student/books/${book.sourceId}?source=${book.source}`;
            return (
              <div
                key={book.savedId}
                className="group bg-card rounded-xl border border-border overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
              >
                {/* Cover */}
                <Link
                  href={detailUrl}
                  className="block relative aspect-[3/4] bg-muted dark:bg-card overflow-hidden"
                >
                  {book.coverUrl ? (
                    <Image
                      src={book.coverUrl}
                      alt={book.title}
                      fill
                      sizes="(max-width: 768px) 50vw, 20vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      unoptimized
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <BookOpen className="w-12 h-12 text-muted-foreground" />
                    </div>
                  )}
                </Link>

                {/* Info */}
                <div className="p-3 flex flex-col flex-1">
                  <Link href={detailUrl} className="block flex-1">
                    <h3 className="font-semibold text-sm text-foreground line-clamp-2 group-hover:text-primary dark:group-hover:text-primary transition">
                      {book.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                      {book.authors}
                    </p>
                  </Link>

                  {/* Actions */}
                  <div className="flex gap-2 mt-3">
                    <Link
                      href={detailUrl}
                      className="flex-1 text-center bg-primary-light dark:bg-info-bg text-primary dark:text-primary hover:bg-info-bg dark:hover:bg-blue-900/50 rounded-lg py-1.5 text-xs font-medium transition"
                    >
                      View
                    </Link>
                    <button
                      onClick={() => setPendingRemove(book)}
                      disabled={removing === book.id}
                      className="p-1.5 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/10 dark:hover:bg-red-900/40 transition disabled:opacity-50"
                      aria-label="Remove from library"
                      title="Remove from library"
                    >
                      {removing === book.id ? (
                        <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <ConfirmModal
        open={pendingRemove !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRemove(null);
        }}
        title="Remove book?"
        description={
          pendingRemove
            ? `Remove "${pendingRemove.title}" from your library?`
            : ''
        }
        confirmLabel="Remove"
        variant="destructive"
        onConfirm={() => {
          if (pendingRemove) handleRemove(pendingRemove);
        }}
        confirmButtonDisabled={removing !== null}
      />
    </div>
  );
}