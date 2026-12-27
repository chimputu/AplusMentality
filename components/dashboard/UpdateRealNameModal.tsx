'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { Loader2, UserRoundPen, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isPlaceholderName } from '@/lib/auth/profile-name';

interface UpdateRealNameModalProps {
  open: boolean;
  onClose: () => void;
  onUpdated: (firstName: string) => void;
}

export function UpdateRealNameModal({
  open,
  onClose,
  onUpdated,
}: UpdateRealNameModalProps) {
  const router = useRouter();
  const { user: clerkUser } = useUser();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();

    if (!cleanFirst || isPlaceholderName(cleanFirst)) {
      setError('Please enter your real first name.');
      return;
    }
    if (cleanLast && isPlaceholderName(cleanLast)) {
      setError('Please enter a valid last name.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: cleanFirst, lastName: cleanLast }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Could not update your name.');
      }
      toast.success('Your name has been updated.');
      await clerkUser?.reload().catch(() => {});
      onUpdated(cleanFirst);
      onClose();
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not update your name.';
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-real-name-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
              <UserRoundPen className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="update-real-name-title" className="text-lg font-semibold text-foreground">
                Update your name
              </h2>
              <p className="text-xs text-muted-foreground">
                Please set your real name before enrolling or taking assessments.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error ? (
            <div className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          ) : null}

          <div>
            <label htmlFor="modal-first-name" className="mb-1 block text-sm font-medium text-foreground">
              First name *
            </label>
            <Input
              id="modal-first-name"
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="e.g. Chanda"
              autoComplete="given-name"
              autoFocus
              required
            />
          </div>

          <div>
            <label htmlFor="modal-last-name" className="mb-1 block text-sm font-medium text-foreground">
              Last name
            </label>
            <Input
              id="modal-last-name"
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="e.g. Mulenga"
              autoComplete="family-name"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
              Later
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                'Save Name'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
