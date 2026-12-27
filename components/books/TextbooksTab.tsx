// components/books/TextbooksTab.tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Download,
  ExternalLink,
  Scale,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { sourceDisplayLabel } from '@/lib/open-textbooks';

export interface OpenTextbookItem {
  id: string;
  source: 'openstax' | 'open_textbook_library';
  sourceId: string;
  title: string;
  authors: string;
  subject: string;
  publishYear: number | null;
  description: string;
  license: string;
  attribution: string;
  readUrl: string;
  downloadPdfUrl: string | null;
  isHidden?: boolean;
}

interface TextbooksTabProps {
  savedIds: Set<string>;
  onSaved: (key: string) => void;
}

export default function TextbooksTab({ savedIds, onSaved }: TextbooksTabProps) {
  const [textbooks, setTextbooks] = useState<OpenTextbookItem[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch('/api/books/textbooks')
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load textbooks');
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        setTextbooks(Array.isArray(data.textbooks) ? data.textbooks : []);
        setSubjects(Array.isArray(data.subjects) ? data.subjects : []);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load free textbooks right now. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return textbooks.filter((book) => {
      if (selectedSubject !== 'All' && book.subject !== selectedSubject) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.authors.toLowerCase().includes(q) ||
        book.subject.toLowerCase().includes(q) ||
        book.description.toLowerCase().includes(q) ||
        book.license.toLowerCase().includes(q)
      );
    });
  }, [textbooks, selectedSubject, query]);

  async function handleSave(book: OpenTextbookItem) {
    const key = `${book.source}_${book.sourceId}`;
    setSavingKey(key);
    try {
      const res = await fetch('/api/books/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: book.source,
          sourceId: book.sourceId,
          title: book.title,
          authors: book.authors,
          subjects: book.subject,
          publishYear: book.publishYear,
          description: book.description,
          readUrl: book.readUrl,
          downloadPdfUrl: book.downloadPdfUrl,
          license: book.license,
          attribution: book.attribution,
          isCurated: true,
        }),
      });
      if (res.status === 401) {
        toast.error('Please sign in to save textbooks to your library.');
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to save textbook');
      }
      onSaved(key);
      toast.success(`Saved "${book.title}" to My Library.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save textbook');
    } finally {
      setSavingKey(null);
    }
  }

  const subjectOptions = ['All', ...subjects];

  return (
    <div className="space-y-4">
      {/* Search + Subject filter */}
      <div className="rounded-xl border border-border bg-card p-3.5 sm:p-4 space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search textbooks by title, author, subject, or licence..."
            className="w-full pl-9"
            aria-label="Search textbooks"
          />
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter textbooks by subject">
          {subjectOptions.map((subject) => {
            const active = selectedSubject === subject;
            return (
              <button
                key={subject}
                type="button"
                onClick={() => setSelectedSubject(subject)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground'
                }`}
              >
                {subject}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-52 animate-pulse rounded-xl border border-border bg-muted" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6 text-center">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <BookOpen className="mx-auto mb-2 h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">No textbooks match your search</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Try clearing your search or choosing another subject.
          </p>
        </div>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Showing {filtered.length} free, openly licensed textbook{filtered.length !== 1 ? 's' : ''}. Links open official publisher pages.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((book) => {
              const key = `${book.source}_${book.sourceId}`;
              const isSaved = savedIds.has(key);
              const isSaving = savingKey === key;

              return (
                <article
                  key={book.id}
                  className="flex h-full flex-col rounded-xl border border-border bg-card p-4 shadow-xs transition hover:shadow-md"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-primary-light px-2.5 py-0.5 text-[11px] font-medium text-primary dark:bg-blue-950/60 dark:text-blue-300">
                      {book.subject}
                    </span>
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {sourceDisplayLabel(book.source)}
                    </span>
                    {book.publishYear ? (
                      <span className="text-[11px] text-muted-foreground">{book.publishYear}</span>
                    ) : null}
                  </div>

                  <h3 className="mt-2.5 text-[15px] font-semibold leading-snug text-foreground">
                    {book.title}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-muted-foreground">{book.authors}</p>

                  {book.description ? (
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                      {book.description}
                    </p>
                  ) : null}

                  {/* Licence & Attribution */}
                  <div className="mt-3 rounded-lg border border-border bg-muted/50 px-3 py-2 text-[11px] text-muted-foreground">
                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                      <Scale className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span>Licence: {book.license}</span>
                    </div>
                    <p className="mt-0.5">{book.attribution || `${book.authors} — ${sourceDisplayLabel(book.source)}`}</p>
                  </div>

                  {/* Actions */}
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-3.5">
                    <a
                      href={book.readUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition hover:bg-primary-hover"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Read online
                    </a>

                    {book.downloadPdfUrl ? (
                      <a
                        href={book.downloadPdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Download PDF
                      </a>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => handleSave(book)}
                      disabled={isSaved || isSaving}
                      className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-70 ${
                        isSaved
                          ? 'border-amber-300 bg-warning-bg text-amber-800 dark:border-amber-700 dark:text-warning'
                          : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                      }`}
                      aria-label={isSaved ? 'Saved to My Library' : 'Save textbook'}
                    >
                      <BookMarked className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {isSaved ? 'Saved' : isSaving ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
