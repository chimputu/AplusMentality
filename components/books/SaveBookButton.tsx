// components/books/SaveBookButton.tsx
'use client';
import { Button } from '@/components/ui/button';

import { useState, useEffect } from 'react';
import { BookMarked, BookmarkCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';

interface BookData {
  source: 'gutenberg' | 'openlibrary';
  sourceId: string;
  title: string;
  authors: string;
  coverUrl: string | null;
  publishYear: number | null;
  description?: string | null;
  subjects?: string | null;
  language?: string | null;
  readUrl?: string | null;
  downloadPdfUrl?: string | null;
  downloadEpubUrl?: string | null;
}

interface SaveBookButtonProps {
  book: BookData;
  initialSaved?: boolean;
}

export default function SaveBookButton({
  book,
  initialSaved = false,
}: SaveBookButtonProps) {
  const [saved, setSaved] = useState(initialSaved);
  const [loading, setLoading] = useState(false);
  const [bookDbId, setBookDbId] = useState<string | null>(null);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  // Check if already saved (belt and suspenders)
  useEffect(() => {
    if (initialSaved) return;
    fetch('/api/books/saved')
      .then((r) => (r.ok ? r.json() : { books: [] as Array<{ source?: string; sourceId?: string }> }))
      .then((data) => {
        const found = (data.books || []).find(
          (b: { source?: string; sourceId?: string }) => b.source === book.source && b.sourceId === book.sourceId
        );
        if (found) {
          setSaved(true);
          setBookDbId(found.id);
        }
      })
      .catch(() => {});
  }, [book.source, book.sourceId, initialSaved]);

  const handleSave = async () => {
    if (saved) return; // already saved

    setLoading(true);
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

      const data = await res.json();
      setSaved(true);
      setBookDbId(data.book?.id || null);
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : String(err)) || 'Failed to save book');
    } finally {
      setLoading(false);
    }
  };

  // Entry point for the saved-state button: without a DB id there is
  // nothing to confirm against, so just unsave locally (previous behavior).
  const requestRemove = () => {
    if (!bookDbId) {
      setSaved(false);
      return;
    }
    setShowRemoveConfirm(true);
  };

  const handleRemove = async () => {
    if (!bookDbId) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/books/saved/${bookDbId}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to remove');
      }

      setSaved(false);
      setBookDbId(null);
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : String(err)) || 'Failed to remove book');
    } finally {
      setLoading(false);
    }
  };

  if (saved) {
    return (
      <>
        <Button variant="ghost" onClick={requestRemove} disabled={loading}>
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <BookmarkCheck className="w-4 h-4" />
          )}
          In Your Library
        </Button>
        <ConfirmModal
          open={showRemoveConfirm}
          onOpenChange={setShowRemoveConfirm}
          title="Remove book?"
          description="Remove this book from your library?"
          confirmLabel="Remove"
          variant="destructive"
          onConfirm={handleRemove}
          confirmButtonDisabled={loading}
        />
      </>
    );
  }

  return (
    <Button variant="default" onClick={handleSave} disabled={loading}>
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <BookMarked className="w-4 h-4" />
      )}
      Save to Library
    </Button>
  );
}