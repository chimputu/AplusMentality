'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Save,
  Send,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { gradeForPercent, isPass, toPercent } from '@/lib/grading/mu-scale';

export interface PaperSubmissionFileRow {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  scanState: string;
  uploadedAt: string;
}

export interface PaperSubmissionRow {
  id: string;
  attemptNumber: number;
  status: string;
  score: number | null;
  total: number | null;
  percentage: number | null;
  passed: boolean | null;
  gradeLetter: string | null;
  gradePoints: number | null;
  feedback: string | null;
  markedBy: string | null;
  markedAt: string | null;
  releasedAt: string | null;
  submittedAt: string;
  user: {
    clerkId: string;
    name: string | null;
    email: string;
  };
  files: PaperSubmissionFileRow[];
}

interface PaperMarkingClientProps {
  backHref: string;
  assessment: {
    id: string;
    title: string;
    courseCode: string;
    courseTitle: string;
    maxGrade: number;
    passingScore: number;
    passMarkOverride: boolean;
    paperFileName: string | null;
  };
  initialSubmissions: PaperSubmissionRow[];
}

type StatusFilter = 'ALL' | 'PENDING' | 'DRAFT' | 'RELEASED';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'RELEASED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-bg text-success">
        <CheckCircle2 className="w-3.5 h-3.5" /> Released
      </span>
    );
  }
  if (status === 'DRAFT') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-info-bg text-primary">
        <Save className="w-3.5 h-3.5" /> Draft Marked
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
      <Clock className="w-3.5 h-3.5" /> Pending
    </span>
  );
}

export function PaperMarkingClient({
  backHref,
  assessment,
  initialSubmissions,
}: PaperMarkingClientProps) {
  const router = useRouter();
  const [submissions, setSubmissions] = useState<PaperSubmissionRow[]>(initialSubmissions);
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [active, setActive] = useState<PaperSubmissionRow | null>(null);
  const [scoreInput, setScoreInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      ALL: submissions.length,
      PENDING: submissions.filter((s) => s.status === 'PENDING').length,
      DRAFT: submissions.filter((s) => s.status === 'DRAFT').length,
      RELEASED: submissions.filter((s) => s.status === 'RELEASED').length,
    }),
    [submissions],
  );

  const filtered = useMemo(
    () => (filter === 'ALL' ? submissions : submissions.filter((s) => s.status === filter)),
    [submissions, filter],
  );

  function openMarking(row: PaperSubmissionRow) {
    setActive(row);
    setScoreInput(row.score !== null ? String(row.score) : '');
    setFeedbackInput(row.feedback ?? '');
    setError(null);
    setNotice(null);
  }

  async function handleDownload(fileId: string) {
    setError(null);
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/paper-submissions/${fileId}/download`);
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || 'Unable to generate download link.');
        return;
      }
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch {
      setError('Network error preparing file download.');
    }
  }

  async function handleSave(action: 'DRAFT' | 'RELEASE') {
    if (!active) return;
    const total = active.total ?? assessment.maxGrade;
    const numeric = Number(scoreInput);
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > total) {
      setError(`Score must be between 0 and ${total}.`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/assessments/${assessment.id}/paper-submissions/${active.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            score: numeric,
            feedback: feedbackInput,
            action,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save marks.');
        return;
      }

      setSubmissions((prev) =>
        prev.map((row) =>
          row.id === active.id
            ? {
                ...row,
                score: data.score,
                total: data.total,
                percentage: data.percentage,
                passed: data.passed,
                gradeLetter: data.gradeLetter,
                gradePoints: data.gradePoints,
                feedback: data.feedback,
                status: data.status,
                markedBy: data.markedBy,
                markedAt: data.markedAt,
                releasedAt: data.releasedAt,
              }
            : row,
        ),
      );
      setNotice(
        action === 'RELEASE'
          ? `Marks released for ${active.user.name || active.user.email} (${data.percentage}% · ${data.gradeLetter}).`
          : `Draft saved for ${active.user.name || active.user.email}.`,
      );
      setActive(null);
      router.refresh();
    } catch {
      setError('Network error while saving marks.');
    } finally {
      setSaving(false);
    }
  }

  const previewTotal = active ? active.total ?? assessment.maxGrade : assessment.maxGrade;
  const previewScore = Number(scoreInput);
  const previewValid = scoreInput !== '' && Number.isFinite(previewScore) && previewScore >= 0 && previewScore <= previewTotal;
  const previewPercent = previewValid ? toPercent(previewScore, previewTotal) : null;
  const previewBand = previewPercent !== null ? gradeForPercent(previewPercent) : null;
  const previewPassed =
    previewPercent !== null
      ? assessment.passMarkOverride
        ? previewPercent >= assessment.passingScore
        : isPass(previewPercent)
      : null;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex items-start gap-3">
        <Link href={backHref} className="p-2 rounded-lg hover:bg-muted transition mt-0.5">
          <ArrowLeft className="w-5 h-5 text-muted-foreground" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Uploaded Paper Marking Queue</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {assessment.title} · {assessment.courseCode} — {assessment.courseTitle} · Total: {assessment.maxGrade} marks
          </p>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-success-bg text-success text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && !active && (
        <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap border-b border-border pb-3">
        {(
          [
            { key: 'ALL', label: `All (${counts.ALL})` },
            { key: 'PENDING', label: `Pending (${counts.PENDING})` },
            { key: 'DRAFT', label: `Draft (${counts.DRAFT})` },
            { key: 'RELEASED', label: `Released (${counts.RELEASED})` },
          ] as { key: StatusFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
              filter === tab.key
                ? 'bg-primary text-white'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            No {filter === 'ALL' ? '' : filter.toLowerCase() + ' '}submissions yet.
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="divide-y divide-border md:hidden">
              {filtered.map((row) => (
                <div key={row.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {row.user.name || 'Student'}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {row.user.email} · Attempt #{row.attemptNumber}
                      </p>
                    </div>
                    <StatusBadge status={row.status} />
                  </div>

                  {row.files.length > 0 && (
                    <div className="space-y-1">
                      {row.files.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => { void handleDownload(f.id); }}
                          className="flex max-w-full items-center gap-1.5 text-xs text-primary hover:underline"
                        >
                          <Download className="w-3.5 h-3.5 flex-shrink-0" />
                          <span className="truncate">{f.fileName}</span>
                          <span className="shrink-0 text-muted-foreground">({formatBytes(f.sizeBytes)})</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="text-sm">
                      {row.score !== null && row.total !== null ? (
                        <>
                          <span className="font-semibold text-foreground tabular-nums">
                            {row.score}/{row.total}
                          </span>
                          {row.percentage !== null && row.gradeLetter && (
                            <span className="text-xs text-muted-foreground ml-1.5">
                              {row.percentage}% · {row.gradeLetter}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Not marked yet</span>
                      )}
                    </div>
                    <Button size="sm" onClick={() => openMarking(row)}>
                      {row.status === 'PENDING' ? 'Mark' : 'Edit Marks'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-left text-xs font-medium text-muted-foreground uppercase">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Attempt</th>
                    <th className="px-4 py-3">Files</th>
                    <th className="px-4 py-3">Marks / Grade</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((row) => (
                    <tr key={row.id} className="hover:bg-muted/30 transition">
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{row.user.name || 'Student'}</div>
                        <div className="text-xs text-muted-foreground">{row.user.email}</div>
                      </td>
                      <td className="px-4 py-3">#{row.attemptNumber}</td>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          {row.files.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => { void handleDownload(f.id); }}
                              className="flex items-center gap-1.5 text-xs text-primary hover:underline"
                            >
                              <Download className="w-3.5 h-3.5 flex-shrink-0" />
                              <span>{f.fileName}</span>
                              <span className="text-muted-foreground">({formatBytes(f.sizeBytes)})</span>
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {row.score !== null && row.total !== null ? (
                          <div>
                            <span className="font-semibold text-foreground">
                              {row.score}/{row.total}
                            </span>
                            {row.percentage !== null && row.gradeLetter && (
                              <span className="text-xs text-muted-foreground ml-1.5">
                                {row.percentage}% · {row.gradeLetter} ({row.gradePoints ?? 0} pts)
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" onClick={() => openMarking(row)}>
                          {row.status === 'PENDING' ? 'Mark' : 'Edit Marks'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {active && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-card rounded-xl border border-border max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                Mark Submission — Attempt #{active.attemptNumber}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {active.user.name || active.user.email} · {active.user.email}
              </p>
            </div>

            <div className="space-y-1.5 bg-muted/40 rounded-lg p-3">
              <p className="text-xs font-medium text-muted-foreground uppercase">Submitted Files</p>
              {active.files.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { void handleDownload(f.id); }}
                  className="flex items-center gap-2 text-sm text-primary hover:underline"
                >
                  <FileText className="w-4 h-4" />
                  <span>{f.fileName}</span>
                  <span className="text-xs text-muted-foreground">({formatBytes(f.sizeBytes)})</span>
                </button>
              ))}
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-destructive/10 text-destructive text-xs">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="paperMarkScore" className="block text-sm font-medium text-foreground mb-1">
                Marks (0 – {previewTotal})
              </label>
              <Input
                id="paperMarkScore"
                type="number"
                min="0"
                max={previewTotal}
                step="0.5"
                value={scoreInput}
                onChange={(e) => setScoreInput(e.target.value)}
              />
              {previewValid && previewBand && previewPercent !== null && (
                <p className="text-xs text-muted-foreground mt-1.5">
                  Preview: <strong>{previewPercent}%</strong> · Grade <strong>{previewBand.grade}</strong> ·{' '}
                  <strong>{previewBand.points} pts</strong> ·{' '}
                  <span className={previewPassed ? 'text-success font-medium' : 'text-destructive font-medium'}>
                    {previewPassed ? 'Pass' : 'Pass mark not reached'}
                  </span>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="paperMarkFeedback" className="block text-sm font-medium text-foreground mb-1">
                Feedback
              </label>
              <textarea
                id="paperMarkFeedback"
                rows={4}
                value={feedbackInput}
                onChange={(e) => setFeedbackInput(e.target.value)}
                placeholder="Write constructive feedback for the student…"
                className="w-full px-3 py-2 border border-control-border rounded-lg bg-white dark:bg-muted text-foreground text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setActive(null)} disabled={saving}>
                Cancel
              </Button>
              <Button variant="outline" onClick={() => { void handleSave('DRAFT'); }} disabled={saving}>
                <Save className="w-4 h-4 mr-1.5" /> Save Draft
              </Button>
              <Button onClick={() => { void handleSave('RELEASE'); }} disabled={saving}>
                <Send className="w-4 h-4 mr-1.5" /> Release
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
