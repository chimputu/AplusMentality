'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { useCallback, useEffect, useState } from 'react';

interface ModerationFile {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  fileState: string;
  uploadState: string;
}

interface ModerationMaterial {
  id: string;
  title: string;
  description: string | null;
  type: string;
  status: string;
  visibility: string;
  externalUrl: string | null;
  rejectionReason: string | null;
  uploaderRole: string | null;
  course: { id: string; code: string; title: string } | null;
  files: ModerationFile[];
}

interface MaterialReport {
  id: string;
  reason: string;
  details: string | null;
  createdAt: string;
  material: { id: string; title: string; status: string; course: { code: string; title: string } | null };
}

interface Category {
  id: string;
  name: string;
}

const MATERIAL_VISIBILITIES = ['PUBLIC', 'INSTITUTION', 'COURSE', 'SELECTED_STUDENTS', 'PRIVATE'];

export default function ModerationQueue({ role }: { role: string }) {
  const isSuperAdmin = role === 'SUPER_ADMIN';
  const canManageCategories = role === 'ADMIN' || isSuperAdmin;
  const [tab, setTab] = useState<'materials' | 'reports'>('materials');
  const [status, setStatus] = useState('PENDING_REVIEW');
  const [scope, setScope] = useState<'global' | 'institution'>('global');
  const [institutionId, setInstitutionId] = useState('');
  const [materials, setMaterials] = useState<ModerationMaterial[]>([]);
  const [reports, setReports] = useState<MaterialReport[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [visibility, setVisibility] = useState<Record<string, string>>({});
  const [categoryName, setCategoryName] = useState('');
  const [bulkReason, setBulkReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const activeScopeQuery = useCallback(() => {
    if (!isSuperAdmin) return '';
    const params = new URLSearchParams({ scope });
    if (scope === 'institution' && institutionId.trim()) params.set('institutionId', institutionId.trim());
    return `?${params.toString()}`;
  }, [isSuperAdmin, scope, institutionId]);

  useEffect(() => {
    let active = true;
    const scopeParams = new URLSearchParams();
    if (isSuperAdmin) {
      scopeParams.set('scope', scope);
      if (scope === 'institution' && institutionId.trim()) scopeParams.set('institutionId', institutionId.trim());
    }
    const materialsQuery = new URLSearchParams(scopeParams);
    materialsQuery.set('status', status);
    const reportsQuery = new URLSearchParams(scopeParams);
    reportsQuery.set('status', 'OPEN');
    const invalidScope = isSuperAdmin && scope === 'institution' && !institutionId.trim();
    if (invalidScope) return () => { active = false; };

    async function loadQueue() {
      setLoading(true);
      setError('');
      try {
        const [queueResponse, reportResponse, categoryResponse] = await Promise.all([
          fetch(`/api/materials/moderation?${materialsQuery}`, { cache: 'no-store' }),
          fetch(`/api/materials/reports?${reportsQuery}`, { cache: 'no-store' }),
          canManageCategories ? fetch(`/api/materials/categories${activeScopeQuery()}`, { cache: 'no-store' }) : Promise.resolve(null),
        ]);
        if (!queueResponse.ok || !reportResponse.ok || (categoryResponse && !categoryResponse.ok)) throw new Error('Review data could not be loaded.');
        const queueData = await queueResponse.json() as { items: ModerationMaterial[] };
        const reportData = await reportResponse.json() as { items: MaterialReport[] };
        const categoryData = categoryResponse ? await categoryResponse.json() as { items: Category[] } : { items: [] };
        if (!active) return;
        setMaterials(queueData.items);
        setReports(reportData.items);
        setCategories(categoryData.items);
        setSelectedIds([]);
      } catch (requestError) {
        if (!active) return;
        setError(requestError instanceof Error ? requestError.message : 'Review data could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadQueue();
    return () => { active = false; };
  }, [role, isSuperAdmin, canManageCategories, tab, status, scope, institutionId, refreshKey, activeScopeQuery]);

  async function runAction(id: string, action: string, reason?: string, nextVisibility?: string) {
    setMessage('');
    const body: Record<string, string> = { action };
    if (reason) body.reason = reason;
    if (nextVisibility) body.visibility = nextVisibility;
    try {
      const response = await fetch(`/api/materials/moderation/${encodeURIComponent(id)}${activeScopeQuery()}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error((await response.json() as { error?: string }).error ?? 'Action failed.');
      setMessage('Moderation action saved.');
      setRefreshKey((current) => current + 1);
    } catch (actionError) {
      setMessage(actionError instanceof Error ? actionError.message : 'Action failed.');
    }
  }

  async function runBulkAction(action: string) {
    if (selectedIds.length === 0) return;
    try {
      const response = await fetch(`/api/materials/moderation/bulk${activeScopeQuery()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds, action, ...(bulkReason ? { reason: bulkReason } : {}) }),
      });
      if (!response.ok) throw new Error('Bulk action failed.');
      const data = await response.json() as { results: Array<{ ok: boolean }> };
      const succeeded = data.results.filter((result) => result.ok).length;
      setMessage(`${succeeded} of ${data.results.length} materials updated.`);
      setRefreshKey((current) => current + 1);
    } catch (actionError) {
      setMessage(actionError instanceof Error ? actionError.message : 'Bulk action failed.');
    }
  }

  async function reviewReport(id: string, nextStatus: 'ACTIONED' | 'DISMISSED') {
    try {
      const response = await fetch(`/api/materials/reports/${encodeURIComponent(id)}${activeScopeQuery()}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) throw new Error('Report could not be updated.');
      setMessage('Report review saved.');
      setRefreshKey((current) => current + 1);
    } catch (reviewError) {
      setMessage(reviewError instanceof Error ? reviewError.message : 'Report could not be updated.');
    }
  }

  async function addCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const response = await fetch(`/api/materials/categories${activeScopeQuery()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: categoryName }),
      });
      if (!response.ok) throw new Error('Category could not be added.');
      setCategoryName('');
      setRefreshKey((current) => current + 1);
      setMessage('Category saved.');
    } catch (categoryError) {
      setMessage(categoryError instanceof Error ? categoryError.message : 'Category could not be added.');
    }
  }

  async function deleteCategory(id: string) {
    try {
      const response = await fetch(`/api/materials/categories/${encodeURIComponent(id)}${activeScopeQuery()}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Category could not be deleted.');
      setRefreshKey((current) => current + 1);
    } catch (categoryError) {
      setMessage(categoryError instanceof Error ? categoryError.message : 'Category could not be deleted.');
    }
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  return (
    <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header>
        <h1 className="text-2xl font-bold text-gray-950 dark:text-white sm:text-3xl">Learning materials moderation</h1>
        <p className="mt-1 text-sm text-muted-foreground dark:text-gray-300">Review materials and reader reports within your authorized scope.</p>
      </header>

      {isSuperAdmin && (
        <section aria-label="Platform moderation scope" className="grid gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-warning/30 dark:bg-amber-950 sm:grid-cols-2">
          <label className="block"><span className="mb-1 block text-sm font-medium">Scope</span><select value={scope} onChange={(event) => setScope(event.target.value as typeof scope)} className="min-h-11 w-full rounded-lg border border-control-border bg-white px-3 dark:border-gray-600 dark:bg-card"><option value="global">Global</option><option value="institution">Institution</option></select></label>
          {scope === 'institution' && <label className="block"><span className="mb-1 block text-sm font-medium">Institution ID</span><Input className="min-h-11 w-full" value={institutionId} onChange={(event) => setInstitutionId(event.target.value)} maxLength={64} /></label>}
        </section>
      )}

      <div className="flex flex-wrap gap-2 border-b border-border" role="tablist" aria-label="Moderation views">
        <button type="button" role="tab" aria-selected={tab === 'materials'} onClick={() => setTab('materials')} className={`min-h-11 border-b-2 px-4 text-sm font-semibold ${tab === 'materials' ? 'border-blue-700 text-primary dark:text-blue-300' : 'border-transparent text-muted-foreground dark:text-gray-300'}`}>Materials</button>
        <button type="button" role="tab" aria-selected={tab === 'reports'} onClick={() => setTab('reports')} className={`min-h-11 border-b-2 px-4 text-sm font-semibold ${tab === 'reports' ? 'border-blue-700 text-primary dark:text-blue-300' : 'border-transparent text-muted-foreground dark:text-gray-300'}`}>Reports</button>
      </div>

      {tab === 'materials' && <label className="block max-w-sm"><span className="mb-1 block text-sm font-medium text-foreground">Status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className="min-h-11 w-full rounded-lg border border-control-border bg-white px-3 dark:border-gray-600 dark:bg-card dark:text-gray-100">{['PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'UNPUBLISHED', 'ARCHIVED'].map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select></label>}
      {isSuperAdmin && scope === 'institution' && !institutionId.trim() && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-warning dark:bg-amber-950 dark:text-amber-100">Enter an institution ID to view its queue.</p>}
      {message && <p role="status" className="rounded-lg bg-primary-light p-3 text-sm text-blue-900 dark:bg-blue-950 dark:text-blue-100">{message}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-destructive dark:bg-red-950 dark:text-red-200">{error}</p>}
      {loading && !(isSuperAdmin && scope === 'institution' && !institutionId.trim()) && <div role="status" className="h-24 animate-pulse rounded-xl bg-muted dark:bg-card">Loading moderation queue…</div>}

      {!loading && !(isSuperAdmin && scope === 'institution' && !institutionId.trim()) && tab === 'materials' && (
        <>
          {selectedIds.length > 0 && <section aria-label="Bulk actions" className="flex flex-wrap items-end gap-3 rounded-xl border border-primary/30 bg-primary-light p-4 dark:border-blue-900 dark:bg-blue-950"><p className="mr-auto self-center text-sm font-medium">{selectedIds.length} selected</p><label className="min-w-52"><span className="sr-only">Bulk rejection reason</span><Input className="min-h-11 w-full" value={bulkReason} onChange={(event) => setBulkReason(event.target.value)} maxLength={500} placeholder="Rejection reason" /></label><Button variant="ghost" type="button" onClick={() => void runBulkAction('APPROVE')}>Approve</Button><Button variant="ghost" type="button" onClick={() => void runBulkAction('REJECT')} disabled={!bulkReason.trim()}>Reject</Button><Button variant="ghost" type="button" onClick={() => void runBulkAction('UNPUBLISH')}>Unpublish</Button><Button variant="ghost" type="button" onClick={() => void runBulkAction('DELETE')}>Delete</Button></section>}
          {materials.length === 0 && <p className="rounded-xl border border-dashed border-control-border p-10 text-center text-sm text-muted-foreground dark:border-border dark:text-gray-300">No materials in this queue.</p>}
          <div className="grid gap-4 xl:grid-cols-2">
            {materials.map((material) => {
              const file = material.files[0];
              return <article key={material.id} className="rounded-xl border border-border bg-white p-4 shadow-sm dark:border-border dark:bg-card">
                <div className="flex items-start gap-3">
                  <input type="checkbox" aria-label={`Select ${material.title}`} checked={selectedIds.includes(material.id)} onChange={() => toggleSelected(material.id)} className="mt-1 h-5 w-5 rounded border-gray-400 text-primary focus:ring-ring" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="break-words text-lg font-semibold text-gray-950 dark:text-white">{material.title}</h2><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground dark:bg-card dark:text-gray-300">{material.status.replaceAll('_', ' ')}</span></div>
                    {material.description && <p className="mt-2 line-clamp-3 text-sm text-muted-foreground dark:text-gray-300">{material.description}</p>}
                    <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2"><div><dt className="text-muted-foreground">Type / uploader</dt><dd className="text-foreground">{material.type.replaceAll('_', ' ')} / {material.uploaderRole ?? 'anonymized'}</dd></div><div><dt className="text-muted-foreground">Course</dt><dd className="text-foreground">{material.course ? `${material.course.code} · ${material.course.title}` : 'No course'}</dd></div><div><dt className="text-muted-foreground">Visibility</dt><dd className="text-foreground">{material.visibility.replaceAll('_', ' ')}</dd></div><div><dt className="text-muted-foreground">File scan</dt><dd className="text-foreground">{file ? `${file.fileState} · ${file.originalName}` : 'External link'}</dd></div></dl>
                    {material.rejectionReason && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-destructive dark:bg-red-950 dark:text-red-200">Reason: {material.rejectionReason}</p>}
                    <div className="mt-4 flex flex-wrap items-end gap-2">
                      {file?.fileState === 'CLEAN' && <Button variant="ghost" type="button" onClick={() => window.open(`/api/materials/moderation/${encodeURIComponent(material.id)}/file${activeScopeQuery()}`, '_blank', 'noopener,noreferrer')}>Review file</Button>}
                      {material.externalUrl && <a href={material.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-lg border border-control-border px-3 text-sm font-medium dark:border-gray-600 dark:text-gray-100">Open source</a>}
                      {material.status === 'PENDING_REVIEW' && <Button variant="ghost" type="button" onClick={() => void runAction(material.id, 'APPROVE')}>Approve</Button>}
                      {material.status === 'PENDING_REVIEW' && <Button variant="ghost" type="button" onClick={() => void runAction(material.id, 'REJECT', reasons[material.id])} disabled={!reasons[material.id]?.trim()}>Reject</Button>}
                      {material.status === 'PUBLISHED' && <Button variant="ghost" type="button" onClick={() => void runAction(material.id, 'UNPUBLISH')}>Unpublish</Button>}
                      <Button variant="ghost" type="button" onClick={() => void runAction(material.id, 'DELETE')}>Delete</Button>
                    </div>
                    {material.status === 'PENDING_REVIEW' && <label className="mt-3 block"><span className="mb-1 block text-xs font-medium text-muted-foreground dark:text-gray-300">Rejection reason</span><Input className="min-h-11 w-full" value={reasons[material.id] ?? ''} onChange={(event) => setReasons((current) => ({ ...current, [material.id]: event.target.value }))} maxLength={500} /></label>}
                    <div className="mt-3 flex flex-wrap items-end gap-2"><label><span className="mb-1 block text-xs font-medium text-muted-foreground dark:text-gray-300">Change visibility</span><select value={visibility[material.id] ?? material.visibility} onChange={(event) => setVisibility((current) => ({ ...current, [material.id]: event.target.value }))} className="min-h-11 rounded-lg border border-control-border bg-white px-3 text-sm dark:border-gray-600 dark:bg-card dark:text-gray-100">{MATERIAL_VISIBILITIES.filter((value) => value !== 'PUBLIC' || (isSuperAdmin && material.visibility === 'PUBLIC')).map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select></label><Button variant="ghost" type="button" onClick={() => void runAction(material.id, 'CHANGE_VISIBILITY', undefined, visibility[material.id] ?? material.visibility)}>Save visibility</Button></div>
                  </div>
                </div>
              </article>;
            })}
          </div>
        </>
      )}

      {!loading && !(isSuperAdmin && scope === 'institution' && !institutionId.trim()) && tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 && <p className="rounded-xl border border-dashed border-control-border p-10 text-center text-sm text-muted-foreground dark:border-border dark:text-gray-300">No open reports.</p>}
          {reports.map((report) => <article key={report.id} className="rounded-xl border border-border bg-white p-4 dark:border-border dark:bg-card"><div className="flex flex-col gap-3 sm:flex-row sm:items-start"><div className="min-w-0 flex-1"><h2 className="text-base font-semibold text-gray-950 dark:text-white">{report.material.title}</h2><p className="mt-1 text-sm text-muted-foreground dark:text-gray-300">{report.reason.replaceAll('_', ' ')} · {report.material.course?.code ?? 'No course'}</p>{report.details && <p className="mt-3 whitespace-pre-wrap text-sm text-foreground dark:text-gray-200">{report.details}</p>}<time className="mt-2 block text-xs text-muted-foreground" dateTime={report.createdAt}>{new Date(report.createdAt).toLocaleString()}</time></div><div className="flex gap-2"><Button variant="ghost" type="button" onClick={() => void reviewReport(report.id, 'ACTIONED')}>Action taken</Button><Button variant="ghost" type="button" onClick={() => void reviewReport(report.id, 'DISMISSED')}>Dismiss</Button></div></div></article>)}
        </div>
      )}

      {canManageCategories && !(isSuperAdmin && scope === 'institution' && !institutionId.trim()) && <section className="space-y-3 rounded-xl border border-border bg-white p-4 dark:border-border dark:bg-card"><h2 className="text-lg font-semibold text-gray-950 dark:text-white">Categories</h2><form onSubmit={addCategory} className="flex flex-col gap-2 sm:flex-row"><label className="sr-only" htmlFor="material-category">New category</label><Input className="min-h-11 flex-1" id="material-category" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} minLength={2} maxLength={48} required placeholder="Category name" /><Button variant="ghost" type="submit">Add category</Button></form><ul className="flex flex-wrap gap-2">{categories.map((category) => <li key={category.id} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-muted px-3 text-sm text-gray-800 dark:bg-card dark:text-gray-100">{category.name}<Button variant="ghost" type="button" aria-label={`Delete ${category.name} category`} onClick={() => void deleteCategory(category.id)}>×</Button></li>)}</ul></section>}
    </main>
  );
}