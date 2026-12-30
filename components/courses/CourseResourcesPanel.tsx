// components/courses/CourseResourcesPanel.tsx
'use client';

import { useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  ExternalLink,
  MessageSquarePlus,
  CheckCircle2,
  Scale,
} from 'lucide-react';

interface CourseResourceItem {
  id: string;
  source: string;
  sourceLabel: string;
  title: string;
  authors: string | null;
  url: string;
  downloadPdfUrl: string | null;
  license: string;
  attribution: string | null;
  notes: string | null;
}

interface CourseResourcesPanelProps {
  courseId: string;
  courseTitle?: string;
}

export function CourseResourcesPanel({
  courseId,
  courseTitle,
}: CourseResourcesPanelProps) {
  const [resources, setResources] = useState<CourseResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showRequestForm, setShowRequestForm] = useState(false);
  const [topic, setTopic] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [requestDone, setRequestDone] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/courses/${encodeURIComponent(courseId)}/resources`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load course resources.');
        return res.json() as Promise<{ resources?: CourseResourceItem[] }>;
      })
      .then((data) => {
        if (active) {
          setResources(Array.isArray(data.resources) ? data.resources : []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load resources.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setRequestError(null);
    try {
      const res = await fetch(
        `/api/student/courses/${encodeURIComponent(courseId)}/resource-request`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topic, details }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setRequestError(data.error ?? 'Could not submit your request.');
        return;
      }
      setRequestDone(true);
      setTopic('');
      setDetails('');
      setShowRequestForm(false);
    } catch {
      setRequestError('Network error while submitting request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      className="rounded-xl border border-border bg-card p-5"
      aria-labelledby="course-resources-heading"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" strokeWidth={1.6} />
          <h2
            id="course-resources-heading"
            className="text-sm font-semibold text-foreground"
          >
            Recommended Open Resources
          </h2>
        </div>
        {!loading && resources.length > 0 && (
          <button
            type="button"
            onClick={() => setShowRequestForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.6} />
            Request a resource
          </button>
        )}
      </div>

      {loading && (
        <p className="text-xs text-muted-foreground">Loading approved resources...</p>
      )}

      {!loading && error && (
        <p className="text-xs text-destructive">{error}</p>
      )}

      {!loading && !error && resources.length === 0 && (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4">
          <p className="text-xs text-muted-foreground">
            No approved open textbooks or lecturer notes are linked to{' '}
            {courseTitle ? <span className="font-medium text-foreground">{courseTitle}</span> : 'this course'}{' '}
            yet.
          </p>
          {requestDone ? (
            <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />
              Request sent. Your lecturer or admin will review it.
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowRequestForm(true)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.6} />
              Request a resource
            </button>
          )}
        </div>
      )}

      {!loading && !error && resources.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {resources.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-lg border border-border bg-background p-4"
            >
              <div>
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                    {item.sourceLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    <Scale className="h-3 w-3" strokeWidth={1.6} />
                    {item.license}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                {item.authors && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.authors}</p>
                )}
                {item.attribution && (
                  <p className="mt-2 text-[11px] text-muted-foreground">{item.attribution}</p>
                )}
                {item.notes && (
                  <p className="mt-1.5 text-xs text-foreground/80">{item.notes}</p>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                >
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.6} />
                  Read online
                </a>
                {item.downloadPdfUrl && (
                  <a
                    href={item.downloadPdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
                    Download PDF
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {showRequestForm && (
        <form
          onSubmit={handleSubmitRequest}
          className="mt-4 space-y-3 rounded-lg border border-border bg-muted/20 p-4"
        >
          <p className="text-xs font-semibold text-foreground">
            Request a legal open resource for this course
          </p>
          <div>
            <label
              htmlFor={`resource-topic-${courseId}`}
              className="mb-1 block text-xs text-muted-foreground"
            >
              Topic or textbook needed
            </label>
            <input
              id={`resource-topic-${courseId}`}
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Network penetration testing labs or notes"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <div>
            <label
              htmlFor={`resource-details-${courseId}`}
              className="mb-1 block text-xs text-muted-foreground"
            >
              Additional details (optional)
            </label>
            <textarea
              id={`resource-details-${courseId}`}
              rows={2}
              maxLength={1000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Mention specific topics, week, or exam objectives."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          {requestError && (
            <p className="text-xs text-destructive">{requestError}</p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? 'Sending...' : 'Submit request'}
            </button>
            <button
              type="button"
              onClick={() => setShowRequestForm(false)}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
