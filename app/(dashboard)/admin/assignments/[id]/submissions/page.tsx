// app/(dashboard)/admin/assignments/[id]/submissions/page.tsx
'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Download, ExternalLink, FileText, X } from 'lucide-react';
import { formatDateTime } from '@/lib/date-format';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';
import { Dialog } from '@/components/ui/dialog';

interface Submission {
  id: string;
  userId: string;
  fileUrl: string | null;
  responseId: string | null;
  score: number | null;
  total: number | null;
  feedback: string | null;
  status: 'PENDING' | 'GRADED' | 'RETURNED';
  submittedAt: string;
  gradedAt: string | null;
  user: {
    name: string | null;
    email: string;
    clerkId: string;
    imageUrl: string | null;
  };
}

interface Assignment {
  id: string;
  title: string;
  description: string | null;
  maxScore: number | null;
  dueDate: string | null;
  submissions: Submission[];
}

/**
 * Wraps a PDF URL with Google Docs Viewer for reliable inline display.
 * Works across all browsers — Windows, Mac, Android, iOS.
 */
function getGoogleDocsViewerUrl(fileUrl: string): string {
  const encoded = encodeURIComponent(fileUrl);
  return `https://docs.google.com/viewer?url=${encoded}&embedded=true`;
}

export default function AdminSubmissionsPage() {
  const params = useParams();
  const assignmentId = params.id as string;

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtering
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'GRADED'>('ALL');

  // Grading modal state
  const [grading, setGrading] = useState<Submission | null>(null);
  const [scoreInput, setScoreInput] = useState('');
  const [totalInput, setTotalInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await fetch(`/api/assignments/${assignmentId}/submissions`);
      if (!res.ok) throw new Error('Failed to load submissions');
      const data = await res.json();
      setAssignment(data);
      setTotalInput(String(data.maxScore ?? 100));
    } catch (e: unknown) {
      setError((e instanceof Error ? e.message : String(e)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (assignmentId) queueMicrotask(() => { void load(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId]);

  const openGradeModal = (sub: Submission) => {
    setGrading(sub);
    setScoreInput(sub.score !== null ? String(sub.score) : '');
    setTotalInput(String(sub.total ?? assignment?.maxScore ?? 100));
    setFeedbackInput(sub.feedback ?? '');
  };

  const closeModal = () => {
    setGrading(null);
    setScoreInput('');
    setFeedbackInput('');
  };

  const saveGrade = async () => {
    if (!grading) return;
    if (!scoreInput) {
      toast.error('Please enter a score');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(
        `/api/assignments/submissions/${grading.id}/grade`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            score: scoreInput,
            total: totalInput,
            feedback: feedbackInput,
          }),
        }
      );

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to save grade');
      }

      closeModal();
      await load();
    } catch (e: unknown) {
      toast.error((e instanceof Error ? e.message : String(e)));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-center py-8">Loading...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;
  if (!assignment) return <div className="text-center py-8">Not found.</div>;

  const filtered = assignment.submissions.filter((s) => {
    if (filter === 'ALL') return true;
    return s.status === filter;
  });

  const stats = {
    total: assignment.submissions.length,
    graded: assignment.submissions.filter((s) => s.status === 'GRADED').length,
    pending: assignment.submissions.filter((s) => s.status === 'PENDING').length,
  };

  return (
    <div className="max-w-page mx-auto space-y-6">
      {/* Back */}
      <Link
        href="/admin/assignments"
        className="inline-flex items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Assignments
      </Link>

      {/* Header */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {assignment.title}
            </h1>
            {assignment.description && (
              <p className="text-muted-foreground dark:text-muted-foreground mt-1">{assignment.description}</p>
            )}
          </div>
          <a
            href={`/api/export/gradebook?assignmentId=${assignmentId}`}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export Grades
          </a>
        </div>
        <div className="flex flex-wrap gap-4 mt-4 text-sm">
          <span className="text-muted-foreground dark:text-muted-foreground">
            📄 {stats.total} submission{stats.total !== 1 ? 's' : ''}
          </span>
          <span className="text-success">
            ✅ {stats.graded} graded
          </span>
          <span className="text-yellow-600 dark:text-warning">
            ⏳ {stats.pending} pending
          </span>
          {assignment.maxScore && (
            <span className="text-muted-foreground dark:text-muted-foreground">
              🎯 Max score: {assignment.maxScore}
            </span>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2">
        {(['ALL', 'PENDING', 'GRADED'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              filter === f
                ? 'bg-primary text-white'
                : 'bg-muted text-foreground hover:bg-muted dark:hover:bg-muted'
            }`}
          >
            {f === 'ALL' ? 'All' : f === 'PENDING' ? 'Pending' : 'Graded'}
          </button>
        ))}
      </div>

      {/* Submissions list */}
      {filtered.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-xl border border-border dark:border-border">
          <FileText className="w-12 h-12 text-gray-300 dark:text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">
            {filter === 'ALL'
              ? 'No submissions yet.'
              : `No ${filter.toLowerCase()} submissions.`}
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted dark:bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-left">Student</th>
                  <th className="px-4 py-3 text-left">File</th>
                  <th className="px-4 py-3 text-left">Submitted</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Score</th>
                  <th className="px-4 py-3 text-left">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {filtered.map((sub) => (
                  <tr key={sub.id} className="hover:bg-muted">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {sub.user.imageUrl ? (
                          <Image
                            src={sub.user.imageUrl}
                            alt=""
                            width={32}
                            height={32}
                            className="w-8 h-8 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-muted flex items-center justify-center text-xs font-medium">
                            {(sub.user.name || sub.user.email).charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="font-medium text-foreground">
                            {sub.user.name || '—'}
                          </div>
                          <div className="text-xs text-muted-foreground">{sub.user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {sub.fileUrl ? (
                        <a
                          href={getGoogleDocsViewerUrl(sub.fileUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" /> Open
                        </a>
                      ) : sub.responseId ? (
                        <span className="text-xs text-muted-foreground">
                          Form: {sub.responseId.slice(0, 12)}…
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {formatDateTime(sub.submittedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          sub.status === 'GRADED'
                            ? 'bg-success-bg text-success dark:bg-success-bg dark:text-success'
                            : sub.status === 'RETURNED'
                            ? 'bg-info-bg text-primary dark:bg-info-bg dark:text-primary'
                            : 'bg-warning-bg text-warning dark:bg-warning-bg dark:text-warning'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {sub.score !== null ? (
                        <span className="font-semibold text-foreground">
                          {sub.score}/{sub.total ?? assignment.maxScore ?? '—'}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => openGradeModal(sub)}
                        className="text-primary hover:underline text-sm font-medium"
                      >
                        {sub.status === 'GRADED' ? 'Edit grade' : 'Grade'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Grading Modal */}
      {grading && (
        <Dialog open onOpenChange={(open) => { if (!open) { closeModal(); } }} ariaLabel="Grade submission" size="sm" className="max-w-md">
          <div className="p-6">
            

            <h2 className="text-lg font-bold text-foreground mb-1">
              Grade Submission
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              {grading.user.name || grading.user.email}
            </p>

            {/* File preview link — uses Google Docs Viewer for inline PDF */}
            {grading.fileUrl && (
              <a
                href={getGoogleDocsViewerUrl(grading.fileUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-primary hover:underline mb-4"
              >
                <Download className="w-4 h-4" /> Open submitted file
              </a>
            )}

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Score
                  </label>
                  <Input className="w-full" type="number" value={scoreInput} onChange={(e) => setScoreInput(e.target.value)} placeholder="85" min="0" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">
                    Out of
                  </label>
                  <Input className="w-full" type="number" value={totalInput} onChange={(e) => setTotalInput(e.target.value)} placeholder="100" min="0" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Feedback
                </label>
                <Textarea className="w-full" value={feedbackInput} onChange={(e) => setFeedbackInput(e.target.value)} rows={4} placeholder="Comments for the student..." />
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <Button variant="secondary" onClick={closeModal} disabled={saving}>
                Cancel
              </Button>
              <button
                onClick={saveGrade}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save Grade'}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}