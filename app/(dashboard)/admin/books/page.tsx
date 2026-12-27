// app/(dashboard)/admin/books/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { PageHeader } from '@/components/ui/page-shell';
import {
  OPEN_TEXTBOOK_SOURCES,
  sourceDisplayLabel,
  TEXTBOOK_SUBJECTS,
  type OpenTextbookSource,
} from '@/lib/open-textbooks';

interface TextbookRow {
  id: string;
  source: OpenTextbookSource;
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
  isHidden: boolean;
}

const EMPTY_FORM = {
  title: '',
  authors: '',
  subject: 'Computer Science',
  source: 'openstax' as OpenTextbookSource,
  publishYear: '',
  license: 'CC BY-NC-SA 4.0',
  attribution: '',
  description: '',
  readUrl: '',
  downloadPdfUrl: '',
};

export default function AdminBooksPage() {
  const [rows, setRows] = useState<TextbookRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadBooks() {
    setLoading(true);
    try {
      const res = await fetch('/api/books/textbooks?includeHidden=1');
      if (!res.ok) throw new Error('Failed to load textbooks');
      const data = await res.json();
      setRows(Array.isArray(data.textbooks) ? data.textbooks : []);
    } catch {
      toast.error('Failed to load textbooks.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch('/api/books/textbooks?includeHidden=1')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load textbooks');
        return res.json();
      })
      .then((data) => {
        if (!cancelled) setRows(Array.isArray(data.textbooks) ? data.textbooks : []);
      })
      .catch(() => {
        if (!cancelled) toast.error('Failed to load textbooks.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function openAdd() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  }

  function openEdit(row: TextbookRow) {
    setEditingId(row.id);
    setForm({
      title: row.title,
      authors: row.authors,
      subject: row.subject,
      source: row.source,
      publishYear: row.publishYear ? String(row.publishYear) : '',
      license: row.license,
      attribution: row.attribution,
      description: row.description,
      readUrl: row.readUrl,
      downloadPdfUrl: row.downloadPdfUrl ?? '',
    });
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        publishYear: form.publishYear ? Number(form.publishYear) : null,
        downloadPdfUrl: form.downloadPdfUrl.trim() || null,
      };
      const url = editingId ? `/api/books/textbooks/${editingId}` : '/api/books/textbooks';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save textbook');
      toast.success(editingId ? 'Textbook updated.' : 'Textbook added.');
      setShowForm(false);
      await loadBooks();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save textbook');
    } finally {
      setSaving(false);
    }
  }

  async function toggleHidden(row: TextbookRow) {
    try {
      const res = await fetch(`/api/books/textbooks/${row.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isHidden: !row.isHidden }),
      });
      if (!res.ok) throw new Error('Failed to update visibility');
      toast.success(row.isHidden ? 'Textbook shown to students.' : 'Textbook hidden from students.');
      await loadBooks();
    } catch {
      toast.error('Could not update textbook visibility.');
    }
  }

  async function handleDelete(row: TextbookRow) {
    if (!confirm(`Delete "${row.title}" from the curated textbooks list?`)) return;
    try {
      const res = await fetch(`/api/books/textbooks/${row.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete textbook');
      toast.success('Textbook deleted.');
      await loadBooks();
    } catch {
      toast.error('Could not delete textbook.');
    }
  }

  return (
    <div className="max-w-wide mx-auto space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title="Open Textbooks"
          description="Add, edit, or hide free OpenStax and Open Textbook Library books shown in the student Textbooks tab."
        />
        <Button onClick={openAdd} className="shrink-0">
          <Plus className="mr-1.5 h-4 w-4" />
          Add Textbook
        </Button>
      </div>

      {showForm ? (
        <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              {editingId ? 'Edit Textbook' : 'Add Textbook'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Title *</label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Authors *</label>
              <Input
                required
                value={form.authors}
                onChange={(e) => setForm({ ...form, authors: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Subject *</label>
              <Input
                required
                list="textbook-subjects"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
              <datalist id="textbook-subjects">
                {TEXTBOOK_SUBJECTS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Source *</label>
              <select
                className="flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                value={form.source}
                onChange={(e) =>
                  setForm({ ...form, source: e.target.value as OpenTextbookSource })
                }
              >
                {OPEN_TEXTBOOK_SOURCES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Licence *</label>
              <Input
                required
                value={form.license}
                onChange={(e) => setForm({ ...form, license: e.target.value })}
                placeholder="CC BY-NC-SA 4.0"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">Year (optional)</label>
              <Input
                type="number"
                value={form.publishYear}
                onChange={(e) => setForm({ ...form, publishYear: e.target.value })}
                placeholder="2024"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-foreground">
                Official Publisher Page URL *
              </label>
              <Input
                required
                type="url"
                value={form.readUrl}
                onChange={(e) => setForm({ ...form, readUrl: e.target.value })}
                placeholder="https://openstax.org/details/books/..."
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-foreground">
                Official PDF Download URL (leave blank if publisher has none)
              </label>
              <Input
                type="url"
                value={form.downloadPdfUrl}
                onChange={(e) => setForm({ ...form, downloadPdfUrl: e.target.value })}
                placeholder="https://assets.openstax.org/..."
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-foreground">Attribution *</label>
              <Input
                required
                value={form.attribution}
                onChange={(e) => setForm({ ...form, attribution: e.target.value })}
                placeholder="OpenStax, Rice University (2024). Access for free at openstax.org."
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-foreground">Description</label>
              <Textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Textbook'}
            </Button>
          </div>
        </form>
      ) : null}

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm font-medium text-foreground">No curated textbooks in the database yet.</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Run <code className="rounded bg-muted px-1">npx tsx scripts/seed-open-textbooks.ts</code> or add a book above.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <div
              key={row.id}
              className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className={`text-sm font-semibold ${row.isHidden ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                    {row.title}
                  </p>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {row.subject}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {sourceDisplayLabel(row.source)}
                  </span>
                  {row.isHidden ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                      Hidden
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {row.authors} · {row.license}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <Button variant="outline" size="sm" onClick={() => openEdit(row)}>
                  <Pencil className="mr-1 h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button variant="outline" size="sm" onClick={() => toggleHidden(row)}>
                  {row.isHidden ? (
                    <>
                      <Eye className="mr-1 h-3.5 w-3.5" /> Show
                    </>
                  ) : (
                    <>
                      <EyeOff className="mr-1 h-3.5 w-3.5" /> Hide
                    </>
                  )}
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleDelete(row)}>
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
