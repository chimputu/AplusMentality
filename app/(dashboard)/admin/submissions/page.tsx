// app/(dashboard)/admin/submissions/page.tsx
'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  FileText,
  ExternalLink,
  FileQuestion,
  FileCheck,
  ClipboardList,
  X,
  Download,
} from 'lucide-react';
import { formatDateTime } from '@/lib/date-format';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';
import { Dialog } from '@/components/ui/dialog';

interface Submission {
  id: string;
  type: 'QUIZ' | 'TEST' | 'ASSIGNMENT';
  formTitle: string;
  formId: string;
  userId: string;
  user: {
    name: string | null;
    email: string;
    clerkId: string;
    imageUrl: string | null;
  };
  score: number | null;
  total: number | null;
  feedback: string | null;
  status: 'PENDING' | 'GRADED' | 'RETURNED';
  submittedAt: string;
  gradedAt: string | null;
  fileUrl: string | null;
  responseId: string | null;
}

interface Stats {
  total: number;
  graded: number;
  pending: number;
  returned: number;
  byType: {
    quiz: number;
    test: number;
    assignment: number;
  };
}

function getGoogleDocsViewerUrl(fileUrl: string): string {
  const encoded = encodeURIComponent(fileUrl);
  return `https://docs.google.com/viewer?url=${encoded}&embedded=true`;
}

function getTypeIcon(type: string) {
  switch (type) {
    case 'QUIZ':
      return <FileQuestion className="w-4 h-4 text-purple-500" />;
    case 'TEST':
      return <FileCheck className="w-4 h-4 text-orange-500" />;
    case 'ASSIGNMENT':
      return <ClipboardList className="w-4 h-4 text-primary" />;
    default:
      return <FileText className="w-4 h-4 text-muted-foreground" />;
  }
}

function getTypeLabel(type: string) {
  switch (type) {
    case 'QUIZ':
      return 'Quiz';
    case 'TEST':
      return 'Test';
    case 'ASSIGNMENT':
      return 'Assignment';
    default:
      return type;
  }
}

function getSubmissionsHref(type: string, formId: string) {
  switch (type) {
    case 'QUIZ':
      return `/admin/quizzes/${formId}/submissions`;
    case 'TEST':
      return `/admin/tests/${formId}/submissions`;
    case 'ASSIGNMENT':
      return `/admin/assignments/${formId}/submissions`;
    default:
      return '#';
  }
}

export default function AdminSubmissionsPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'QUIZ' | 'TEST' | 'ASSIGNMENT'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'GRADED' | 'RETURNED'>('ALL');

  // Grading modal
  const [grading, setGrading] = useState<Submission | null>(null);
  const [scoreInput, setScoreInput] = useState('');
  const [totalInput, setTotalInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'ALL') params.set('type', typeFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await fetch(`/api/submissions?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load submissions');
      const data = await res.json();
      setSubmissions(data.submissions);
      setStats(data.stats);
    } catch (e: unknown) {
      setError((e instanceof Error ? e.message : String(e)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => { void load(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, statusFilter]);

  const openGradeModal = (sub: Submission) => {
    setGrading(sub);
    setScoreInput(sub.score !== null ? String(sub.score) : '');
    setTotalInput(String(sub.total ?? 100));
    setFeedbackInput(sub.feedback ?? '');
  };

  const closeModal = () => {
    setGrading(null);
    setScoreInput('');
    setFeedbackInput('');
  };

  const saveGrade = async () => {
    if (!grading || !scoreInput) return;
    setSaving(true);
    try {
      let apiUrl = '';
      switch (grading.type) {
        case 'QUIZ':
          apiUrl = `/api/quizzes/submissions/${grading.id}/grade`;
          break;
        case 'TEST':
          apiUrl = `/api/tests/submissions/${grading.id}/grade`;
          break;
        case 'ASSIGNMENT':
          apiUrl = `/api/assignments/submissions/${grading.id}/grade`;
          break;
      }

      const res = await fetch(apiUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          score: scoreInput,
          total: totalInput,
          feedback: feedbackInput,
        }),
      });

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

  if (loading) return <div className="text-center py-8">Loading submissions...</div>;
  if (error) return <div className="text-center py-8 text-destructive">{error}</div>;

  return (
    <div className="max-w-page mx-auto space-y-6">
      {/* Back */}
      <Link
        href="/admin"
        className="inline-flex items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground transition text-sm"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </Link>

      {/* Header */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h1 className="text-2xl font-bold text-foreground">
          All Submissions
        </h1>
        <p className="text-muted-foreground dark:text-muted-foreground mt-1">
          View and grade all student submissions across quizzes, tests, and assignments.
        </p>

        {/* Stats */}
        {stats && (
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
            {stats.returned > 0 && (
              <span className="text-primary dark:text-primary">
                🔄 {stats.returned} returned
              </span>
            )}
            <span className="text-purple-600 dark:text-purple-400">
              📝 {stats.byType.quiz} quizzes
            </span>
            <span className="text-orange-600 dark:text-orange-400">
              📋 {stats.byType.test} tests
            </span>
            <span className="text-primary dark:text-primary">
              📎 {stats.byType.assignment} assignments
            </span>
          </div>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground self-center mr-2">Type:</span>
          {(['ALL', 'QUIZ', 'TEST', 'ASSIGNMENT'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-1.5 ${
                typeFilter === t
                  ? 'bg-primary text-white'
                  : 'bg-muted text-foreground hover:bg-muted dark:hover:bg-muted'
              }`}
            >
              {t !== 'ALL' && getTypeIcon(t)}
              {t === 'ALL' ? 'All Types' : t === 'QUIZ' ? 'Quizzes' : t === 'TEST' ? 'Tests' : 'Assignments'}
            </button>
          ))}
        </div>
        <div className="flex gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground self-center mr-2">Status:</span>
          {(['ALL', 'PENDING', 'GRADED', 'RETURNED'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                statusFilter === s
                  ? 'bg-primary text-white'
                  : 'bg-muted text-foreground hover:bg-muted dark:hover:bg-muted'
              }`}
            >
              {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Submissions list */}
      {submissions.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-xl border border-border dark:border-border">
          <FileText className="w-12 h-12 text-gray-300 dark:text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">
            No submissions found.
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted dark:bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Form</th>
                  <th className="px-4 py-3 text-left">Student</th>
                  <th className="px-4 py-3 text-left">File</th>
                  <th className="px-4 py-3 text-left">Submitted</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Score</th>
                  <th className="px-4 py-3 text-left">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {submissions.map((sub) => (
                  <tr key={`${sub.type}-${sub.id}`} className="hover:bg-muted">
                    {/* Type */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {getTypeIcon(sub.type)}
                        <span className="text-xs font-medium text-muted-foreground dark:text-muted-foreground">
                          {getTypeLabel(sub.type)}
                        </span>
                      </div>
                    </td>

                    {/* Form */}
                    <td className="px-4 py-3">
                      <Link
                        href={getSubmissionsHref(sub.type, sub.formId)}
                        className="text-primary hover:underline font-medium text-foreground"
                      >
                        {sub.formTitle}
                      </Link>
                    </td>

                    {/* Student */}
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

                    {/* File */}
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

                    {/* Submitted */}
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {formatDateTime(sub.submittedAt)}
                    </td>

                    {/* Status */}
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

                    {/* Score */}
                    <td className="px-4 py-3">
                      {sub.score !== null ? (
                        <span className="font-semibold text-foreground">
                          {sub.score}/{sub.total ?? '—'}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>

                    {/* Actions */}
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
            <p className="text-sm text-muted-foreground mb-1">
              {grading.user.name || grading.user.email}
            </p>
            <p className="text-xs text-muted-foreground dark:text-muted-foreground mb-4">
              {getTypeLabel(grading.type)}: {grading.formTitle}
            </p>

            {/* File preview link */}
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
