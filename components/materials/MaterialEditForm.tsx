'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Textarea } from '@/components/ui/textarea';

interface MaterialEditFormProps {
  materialId: string;
  title: string;
  description: string | null;
  year: number | null;
  week: number | null;
  tags: string[];
}

export function MaterialEditForm({ materialId, title, description, year, week, tags }: MaterialEditFormProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextTitle, setNextTitle] = useState(title);
  const [nextDescription, setNextDescription] = useState(description ?? '');
  const [nextYear, setNextYear] = useState(year?.toString() ?? '');
  const [nextWeek, setNextWeek] = useState(week?.toString() ?? '');
  const [nextTags, setNextTags] = useState(tags.join(', '));

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/materials/${materialId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: nextTitle,
          description: nextDescription || null,
          year: nextYear ? Number(nextYear) : null,
          week: nextWeek ? Number(nextWeek) : null,
          tags: [...new Set(nextTags.split(',').map((tag) => tag.trim()).filter(Boolean))],
        }),
      });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        const message = typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
          ? body.error
          : 'Could not update this material.';
        throw new Error(message);
      }
      setEditing(false);
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update this material.');
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <Button variant="ghost" type="button" onClick={() => setEditing(true)}>
        Edit details
      </Button>
    );
  }

  return (
    <form onSubmit={save} className="mt-3 space-y-3 rounded-xl border border-border p-3 dark:border-border" aria-label="Edit pending material">
      <label className="block text-sm font-medium text-foreground">
        Title
        <Input className="mt-1 min-h-11 w-full" value={nextTitle} onChange={(event) => setNextTitle(event.target.value)} required minLength={2} maxLength={160} />
      </label>
      <label className="block text-sm font-medium text-foreground">
        Description
        <Textarea className="mt-1 w-full" value={nextDescription} onChange={(event) => setNextDescription(event.target.value)} maxLength={2000} rows={2} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium text-foreground">
          Year
          <Input className="mt-1 min-h-11 w-full" type="number" min={1900} max={2100} value={nextYear} onChange={(event) => setNextYear(event.target.value)} />
        </label>
        <label className="text-sm font-medium text-foreground">
          Week
          <Input className="mt-1 min-h-11 w-full" type="number" min={1} max={60} value={nextWeek} onChange={(event) => setNextWeek(event.target.value)} />
        </label>
      </div>
      <label className="block text-sm font-medium text-foreground">
        Tags (comma-separated)
        <Input className="mt-1 min-h-11 w-full" value={nextTags} onChange={(event) => setNextTags(event.target.value)} />
      </label>
      {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50">{saving ? 'Saving…' : 'Save changes'}</button>
        <Button variant="ghost" type="button" disabled={saving} onClick={() => setEditing(false)}>Cancel</Button>
      </div>
    </form>
  );
}