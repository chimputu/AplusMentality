'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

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
      <button type="button" onClick={() => setEditing(true)} className="min-h-11 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800">
        Edit details
      </button>
    );
  }

  return (
    <form onSubmit={save} className="mt-3 space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700" aria-label="Edit pending material">
      <label className="block text-sm font-medium text-gray-800 dark:text-gray-200">
        Title
        <input value={nextTitle} onChange={(event) => setNextTitle(event.target.value)} required minLength={2} maxLength={160} className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-700 dark:bg-gray-900" />
      </label>
      <label className="block text-sm font-medium text-gray-800 dark:text-gray-200">
        Description
        <textarea value={nextDescription} onChange={(event) => setNextDescription(event.target.value)} maxLength={2000} rows={2} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-900" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium text-gray-800 dark:text-gray-200">
          Year
          <input type="number" min={1900} max={2100} value={nextYear} onChange={(event) => setNextYear(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-700 dark:bg-gray-900" />
        </label>
        <label className="text-sm font-medium text-gray-800 dark:text-gray-200">
          Week
          <input type="number" min={1} max={60} value={nextWeek} onChange={(event) => setNextWeek(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-700 dark:bg-gray-900" />
        </label>
      </div>
      <label className="block text-sm font-medium text-gray-800 dark:text-gray-200">
        Tags (comma-separated)
        <input value={nextTags} onChange={(event) => setNextTags(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-700 dark:bg-gray-900" />
      </label>
      {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="min-h-11 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{saving ? 'Saving…' : 'Save changes'}</button>
        <button type="button" disabled={saving} onClick={() => setEditing(false)} className="min-h-11 rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-200 dark:hover:bg-gray-800">Cancel</button>
      </div>
    </form>
  );
}