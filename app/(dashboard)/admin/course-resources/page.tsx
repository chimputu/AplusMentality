// app/(dashboard)/admin/course-resources/page.tsx
'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  AlertCircle,
  Sparkles,
  Plus,
  ExternalLink,
  XCircle,
  Download,
  Scale,
  MessageSquare,
} from 'lucide-react';
import {
  COURSE_RESOURCE_SOURCE_OPTIONS,
  type CourseResourceSource,
} from '@/lib/course-resources';

interface CourseResourceRow {
  id: string;
  courseId: string;
  source: string;
  sourceLabel: string;
  title: string;
  authors: string | null;
  url: string;
  downloadPdfUrl: string | null;
  license: string;
  attribution: string | null;
  notes: string | null;
  matchReason: string | null;
  permissionConfirmed: boolean;
  status: 'PROPOSED' | 'APPROVED' | 'REJECTED';
}

interface CourseCoverageRow {
  id: string;
  code: string;
  title: string;
  category: string | null;
  isPublished: boolean;
  programme: { id: string; name: string; code: string | null } | null;
  coverageStatus: 'WITH_RESOURCES' | 'AWAITING_APPROVAL' | 'EMPTY';
  counts: {
    approved: number;
    proposed: number;
    rejected: number;
    openRequests: number;
  };
  resources: CourseResourceRow[];
}

interface StudentRequestRow {
  id: string;
  courseId: string;
  course: { id: string; code: string; title: string };
  topic: string;
  details: string | null;
  status: string;
  createdAt: string;
  requesterName: string;
}

interface CoverageResponse {
  summary: {
    totalCourses: number;
    withApproved: number;
    awaitingApproval: number;
    empty: number;
    openRequests: number;
  };
  courses: CourseCoverageRow[];
  openRequests: StudentRequestRow[];
}

export default function AdminCourseResourcesPage() {
  const [data, setData] = useState<CoverageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'WITH_RESOURCES' | 'AWAITING_APPROVAL' | 'EMPTY'>('ALL');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add resource modal/panel state
  const [addingForCourse, setAddingForCourse] = useState<CourseCoverageRow | null>(null);
  const [source, setSource] = useState<CourseResourceSource>('openstax');
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [url, setUrl] = useState('');
  const [downloadPdfUrl, setDownloadPdfUrl] = useState('');
  const [license, setLicense] = useState('CC BY 4.0');
  const [attribution, setAttribution] = useState('');
  const [notes, setNotes] = useState('');
  const [permissionConfirmed, setPermissionConfirmed] = useState(false);
  const [approveNow, setApproveNow] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const loadCoverage = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/course-resources/coverage');
      const json = (await res.json().catch(() => null)) as CoverageResponse & { error?: string } | null;
      if (!res.ok || !json) {
        setError(json?.error ?? 'Failed to load coverage report.');
        setLoading(false);
        return;
      }
      setData(json);
      setError(null);
    } catch {
      setError('Network error while loading coverage report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/course-resources/coverage')
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as
          | (CoverageResponse & { error?: string })
          | null;
        if (!active) return;
        if (!res.ok || !json) {
          setError(json?.error ?? 'Failed to load coverage report.');
        } else {
          setData(json);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError('Network error while loading coverage report.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleBulkPropose() {
    setBusyAction('bulk-propose');
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/course-resources/coverage', {
        method: 'POST',
      });
      const json = (await res.json().catch(() => ({}))) as {
        scannedCourses?: number;
        proposedCreated?: number;
        error?: string;
      };
      if (!res.ok) {
        setFeedback(json.error ?? 'Failed to propose matches.');
      } else {
        setFeedback(
          `Scanned ${json.scannedCourses ?? 0} course(s). Added ${json.proposedCreated ?? 0} new proposed match(es) awaiting review.`,
        );
        await loadCoverage();
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleProposeForCourse(courseId: string) {
    setBusyAction(`propose-${courseId}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/courses/${encodeURIComponent(courseId)}/resources/propose`, {
        method: 'POST',
      });
      const json = (await res.json().catch(() => ({}))) as { created?: number; error?: string };
      if (!res.ok) {
        setFeedback(json.error ?? 'Failed to propose matches.');
      } else {
        setFeedback(`Added ${json.created ?? 0} proposed match(es).`);
        await loadCoverage();
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleUpdateResourceStatus(
    courseId: string,
    resourceId: string,
    status: 'APPROVED' | 'REJECTED',
  ) {
    setBusyAction(`${status}-${resourceId}`);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/resources/${encodeURIComponent(resourceId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
      );
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFeedback(json.error ?? 'Could not update resource status.');
      } else {
        await loadCoverage();
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResolveRequest(requestId: string, status: 'FULFILLED' | 'DISMISSED') {
    setBusyAction(`req-${requestId}`);
    try {
      const res = await fetch(
        `/api/admin/course-resources/requests/${encodeURIComponent(requestId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
      );
      if (res.ok) {
        await loadCoverage();
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAddResource(e: React.FormEvent) {
    e.preventDefault();
    if (!addingForCourse) return;
    setFormError(null);
    setBusyAction('add-resource');
    try {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(addingForCourse.id)}/resources`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source,
            title,
            authors,
            url,
            downloadPdfUrl: downloadPdfUrl || null,
            license,
            attribution,
            notes,
            permissionConfirmed: source === 'lecturer_notes' ? permissionConfirmed : true,
            status: approveNow ? 'APPROVED' : 'PROPOSED',
          }),
        },
      );
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setFormError(json.error ?? 'Could not save resource.');
        return;
      }
      setAddingForCourse(null);
      setTitle('');
      setAuthors('');
      setUrl('');
      setDownloadPdfUrl('');
      setAttribution('');
      setNotes('');
      setPermissionConfirmed(false);
      await loadCoverage();
    } finally {
      setBusyAction(null);
    }
  }

  const filteredCourses = (data?.courses ?? []).filter((c) =>
    filter === 'ALL' ? true : c.coverageStatus === filter,
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">
            Course Resource Coverage
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Link legal open textbooks (OpenStax, Open Textbook Library, LibreTexts, DOAB) and
            lecturer notes with sharing permission. Students only see approved resources.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/books"
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
          >
            Manage Open Textbooks
          </Link>
          <button
            type="button"
            onClick={handleBulkPropose}
            disabled={busyAction === 'bulk-propose'}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
            {busyAction === 'bulk-propose' ? 'Matching...' : 'Propose matches for all courses'}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-2.5 text-xs text-foreground">
          {feedback}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {error}
        </div>
      )}

      {loading && (
        <p className="text-xs text-muted-foreground">Loading coverage report...</p>
      )}

      {data && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => setFilter('ALL')}
              className={`rounded-xl border p-4 text-left transition-colors ${
                filter === 'ALL' ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Total courses</span>
                <BookOpen className="h-4 w-4" strokeWidth={1.6} />
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">
                {data.summary.totalCourses}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setFilter('WITH_RESOURCES')}
              className={`rounded-xl border p-4 text-left transition-colors ${
                filter === 'WITH_RESOURCES'
                  ? 'border-emerald-500 bg-emerald-500/5'
                  : 'border-border bg-card hover:bg-muted/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>With resources</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" strokeWidth={1.6} />
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">
                {data.summary.withApproved}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setFilter('AWAITING_APPROVAL')}
              className={`rounded-xl border p-4 text-left transition-colors ${
                filter === 'AWAITING_APPROVAL'
                  ? 'border-amber-500 bg-amber-500/5'
                  : 'border-border bg-card hover:bg-muted/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Awaiting approval</span>
                <Clock className="h-4 w-4 text-amber-600" strokeWidth={1.6} />
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">
                {data.summary.awaitingApproval}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setFilter('EMPTY')}
              className={`rounded-xl border p-4 text-left transition-colors ${
                filter === 'EMPTY'
                  ? 'border-destructive bg-destructive/5'
                  : 'border-border bg-card hover:bg-muted/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Empty courses</span>
                <AlertCircle className="h-4 w-4 text-destructive" strokeWidth={1.6} />
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">
                {data.summary.empty}
              </p>
            </button>
          </div>

          {/* Open student requests */}
          {data.openRequests.length > 0 && (
            <section className="rounded-xl border border-border bg-card p-5">
              <div className="mb-3 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-primary" strokeWidth={1.6} />
                <h2 className="text-sm font-semibold text-foreground">
                  Student Resource Requests ({data.openRequests.length})
                </h2>
              </div>
              <div className="space-y-2">
                {data.openRequests.map((reqItem) => (
                  <div
                    key={reqItem.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
                  >
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        {reqItem.course.code}: {reqItem.topic}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Requested by {reqItem.requesterName}
                        {reqItem.details ? ` — ${reqItem.details}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyAction === `req-${reqItem.id}`}
                        onClick={() => handleResolveRequest(reqItem.id, 'FULFILLED')}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90"
                      >
                        Mark fulfilled
                      </button>
                      <button
                        type="button"
                        disabled={busyAction === `req-${reqItem.id}`}
                        onClick={() => handleResolveRequest(reqItem.id, 'DISMISSED')}
                        className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Courses list */}
          <div className="space-y-4">
            {filteredCourses.length === 0 && (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No courses match this filter.
              </div>
            )}

            {filteredCourses.map((course) => (
              <section
                key={course.id}
                className="rounded-xl border border-border bg-card p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                        {course.code}
                      </span>
                      <h3 className="text-sm font-semibold text-foreground">
                        {course.title}
                      </h3>
                      {course.coverageStatus === 'WITH_RESOURCES' && (
                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                          {course.counts.approved} approved
                        </span>
                      )}
                      {course.coverageStatus === 'AWAITING_APPROVAL' && (
                        <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          {course.counts.proposed} awaiting approval
                        </span>
                      )}
                      {course.coverageStatus === 'EMPTY' && (
                        <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
                          Empty
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {course.programme?.name ?? 'Unassigned programme'}
                      {course.category ? ` · ${course.category}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyAction === `propose-${course.id}`}
                      onClick={() => handleProposeForCourse(course.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
                      Propose matches
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingForCourse(course);
                        setFormError(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
                      Add resource
                    </button>
                  </div>
                </div>

                {course.resources.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {course.resources.map((res) => (
                      <div
                        key={res.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                              {res.sourceLabel}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              <Scale className="h-2.5 w-2.5" strokeWidth={1.6} />
                              {res.license}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                res.status === 'APPROVED'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : res.status === 'PROPOSED'
                                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                    : 'bg-muted text-muted-foreground'
                              }`}
                            >
                              {res.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-semibold text-foreground">
                            {res.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {res.authors ? `${res.authors} · ` : ''}
                            {res.matchReason ?? res.attribution ?? ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={res.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-foreground hover:bg-muted"
                          >
                            <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
                            Open
                          </a>
                          {res.downloadPdfUrl && (
                            <a
                              href={res.downloadPdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] text-foreground hover:bg-muted"
                            >
                              <Download className="h-3 w-3" strokeWidth={1.6} />
                              PDF
                            </a>
                          )}
                          {res.status !== 'APPROVED' && (
                            <button
                              type="button"
                              disabled={busyAction === `APPROVED-${res.id}`}
                              onClick={() =>
                                handleUpdateResourceStatus(course.id, res.id, 'APPROVED')
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3 w-3" strokeWidth={1.6} />
                              Approve
                            </button>
                          )}
                          {res.status !== 'REJECTED' && (
                            <button
                              type="button"
                              disabled={busyAction === `REJECTED-${res.id}`}
                              onClick={() =>
                                handleUpdateResourceStatus(course.id, res.id, 'REJECTED')
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted disabled:opacity-50"
                            >
                              <XCircle className="h-3 w-3" strokeWidth={1.6} />
                              Reject
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        </>
      )}

      {/* Add Resource / Lecturer Notes Modal */}
      {addingForCourse && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleAddResource}
            className="w-full max-w-lg space-y-3 rounded-xl border border-border bg-card p-5 shadow-xl"
          >
            <h2 className="text-sm font-semibold text-foreground">
              Add Legal Resource to {addingForCourse.code}
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Source</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as CourseResourceSource)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                >
                  {COURSE_RESOURCE_SOURCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Licence</label>
                <input
                  type="text"
                  required
                  value={license}
                  onChange={(e) => setLicense(e.target.value)}
                  placeholder="e.g. CC BY 4.0"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted-foreground">Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Authors</label>
                <input
                  type="text"
                  value={authors}
                  onChange={(e) => setAuthors(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">
                  Official URL
                </label>
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted-foreground">
                Official PDF URL (optional)
              </label>
              <input
                type="url"
                value={downloadPdfUrl}
                onChange={(e) => setDownloadPdfUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted-foreground">
                Attribution
              </label>
              <input
                type="text"
                value={attribution}
                onChange={(e) => setAttribution(e.target.value)}
                placeholder="Publisher / author attribution"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
              />
            </div>

            {source === 'lecturer_notes' && (
              <label className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={permissionConfirmed}
                  onChange={(e) => setPermissionConfirmed(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I confirm I own or have explicit permission to share these notes with
                  students.
                </span>
              </label>
            )}

            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={approveNow}
                onChange={(e) => setApproveNow(e.target.checked)}
              />
              Approve immediately (visible to students right away)
            </label>

            {formError && <p className="text-xs text-destructive">{formError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddingForCourse(null)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'add-resource'}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {busyAction === 'add-resource' ? 'Saving...' : 'Save resource'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
