'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ExternalLink,
  RefreshCw,
  UserCheck,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export interface GoogleFormResponseRow {
  id: string;
  responseId: string | null;
  userId: string | null;
  email: string | null;
  score: number | null;
  total: number | null;
  percentage: number | null;
  passed: boolean | null;
  gradeLetter: string | null;
  gradePoints: number | null;
  hasManual: boolean;
  matchReason: string | null;
  status: string;
  submittedAt: string;
  syncedAt: string | null;
  gradedAt: string | null;
  user: {
    id: string;
    clerkId: string;
    name: string | null;
    email: string;
  } | null;
}

export interface StudentOption {
  clerkId: string;
  name: string | null;
  email: string;
}

interface GoogleFormsResultsClientProps {
  backHref: string;
  assessment: {
    id: string;
    title: string;
    courseCode: string;
    courseTitle: string;
    formUrl: string | null;
    googleFormId: string | null;
    googleFormPrefillEntryId: string | null;
    googleFormLastSyncedAt: string | null;
    maxGrade: number;
    passingScore: number;
    isPublished: boolean;
  };
  initialResponses: GoogleFormResponseRow[];
  students: StudentOption[];
}

type StatusFilter = 'ALL' | 'GRADED' | 'PROVISIONAL' | 'UNMATCHED' | 'PENDING';

const MATCH_REASON_LABELS: Record<string, string> = {
  MISSING_TOKEN: 'Missing student token',
  INVALID_TOKEN: 'Invalid or tampered token',
  ASSESSMENT_MISMATCH: 'Token belongs to another assessment',
  STUDENT_NOT_FOUND: 'Student account not found',
  EMAIL_MISMATCH: 'Form email does not match student account',
  MISSING_EMAIL: 'Email not collected in Google Form',
};

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'GRADED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-bg text-success">
        <CheckCircle2 className="w-3.5 h-3.5" /> Graded
      </span>
    );
  }
  if (status === 'PROVISIONAL') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-info-bg text-primary">
        <Clock className="w-3.5 h-3.5" /> Provisional
      </span>
    );
  }
  if (status === 'UNMATCHED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-destructive/10 text-destructive">
        <AlertTriangle className="w-3.5 h-3.5" /> Unmatched
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
      <Clock className="w-3.5 h-3.5" /> Pending
    </span>
  );
}

export function GoogleFormsResultsClient({
  backHref,
  assessment,
  initialResponses,
  students,
}: GoogleFormsResultsClientProps) {
  const router = useRouter();
  const [responses, setResponses] = useState<GoogleFormResponseRow[]>(initialResponses);
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [assigningRow, setAssigningRow] = useState<GoogleFormResponseRow | null>(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assignSuccess, setAssignSuccess] = useState<string | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState(false);

  const counts = useMemo(() => {
    return {
      ALL: responses.length,
      GRADED: responses.filter((r) => r.status === 'GRADED').length,
      PROVISIONAL: responses.filter((r) => r.status === 'PROVISIONAL').length,
      UNMATCHED: responses.filter((r) => r.status === 'UNMATCHED').length,
      PENDING: responses.filter((r) => r.status === 'PENDING').length,
    };
  }, [responses]);

  const filteredResponses = useMemo(() => {
    if (filter === 'ALL') return responses;
    return responses.filter((r) => r.status === filter);
  }, [responses, filter]);

  function openAssign(row: GoogleFormResponseRow) {
    setAssigningRow(row);
    setSelectedUserId('');
    setManualEmail(row.email ?? '');
    setAssignError(null);
    setAssignSuccess(null);
  }

  async function handleAssign() {
    if (!assigningRow) return;
    if (!selectedUserId && !manualEmail.trim()) {
      setAssignError('Select a student or enter their email address.');
      return;
    }

    setAssigning(true);
    setAssignError(null);
    try {
      const res = await fetch(`/api/admin/assessments/${assessment.id}/google-forms/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formResponseId: assigningRow.id,
          ...(selectedUserId ? { userId: selectedUserId } : { email: manualEmail.trim() }),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAssignError(data.error || 'Failed to assign response.');
        return;
      }

      const matchedStudent =
        students.find((s) => s.clerkId === data.userId) ??
        students.find((s) => s.email.toLowerCase() === String(manualEmail).trim().toLowerCase()) ??
        null;

      setResponses((prev) =>
        prev.map((r) =>
          r.id === assigningRow.id
            ? {
                ...r,
                userId: data.userId,
                email: data.email ?? r.email,
                matchReason: null,
                status: data.status,
                percentage: data.percentage,
                passed: data.passed,
                gradeLetter: data.gradeLetter,
                gradePoints: data.gradePoints,
                gradedAt: data.gradedAt ?? r.gradedAt,
                user: matchedStudent
                  ? {
                      id: matchedStudent.clerkId,
                      clerkId: matchedStudent.clerkId,
                      name: matchedStudent.name,
                      email: matchedStudent.email,
                    }
                  : r.user,
              }
            : r
        )
      );

      setAssignSuccess(
        `Assigned response ${assigningRow.responseId} to ${matchedStudent?.name || matchedStudent?.email || manualEmail.trim()}.`
      );
      setAssigningRow(null);
      router.refresh();
    } catch {
      setAssignError('Network error while assigning response.');
    } finally {
      setAssigning(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            href={backHref}
            className="p-2 rounded-lg hover:bg-muted transition mt-0.5"
            aria-label="Back to assessment"
          >
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Google Form Results & Sync
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {assessment.title} · {assessment.courseCode} — {assessment.courseTitle}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {assessment.formUrl && (
            <a
              href={assessment.formUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium border border-control-border rounded-lg hover:bg-muted transition"
            >
              <ExternalLink className="w-4 h-4" /> Open Form
            </a>
          )}
          <Button variant="outline" size="sm" onClick={() => router.refresh()}>
            <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh
          </Button>
        </div>
      </div>

      {/* Sync metadata summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Last Synced</p>
          <p className="text-sm font-semibold text-foreground mt-1">
            {assessment.googleFormLastSyncedAt
              ? formatDate(assessment.googleFormLastSyncedAt)
              : 'Never synced yet'}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Google Form ID</p>
          <p className="text-xs font-mono text-foreground mt-1.5 break-all">
            {assessment.googleFormId || 'Not configured'}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Prefill Entry ID</p>
          <p className="text-xs font-mono text-foreground mt-1.5">
            {assessment.googleFormPrefillEntryId || 'Not configured'}
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase">Unmatched Queue</p>
          <p
            className={`text-2xl font-bold mt-0.5 ${
              counts.UNMATCHED > 0 ? 'text-destructive' : 'text-foreground'
            }`}
          >
            {counts.UNMATCHED}
          </p>
        </div>
      </div>

      {assignSuccess && (
        <div className="p-3 rounded-lg bg-success-bg text-success text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{assignSuccess}</span>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex items-center gap-2 flex-wrap border-b border-border pb-3">
        {(
          [
            { key: 'ALL', label: `All (${counts.ALL})` },
            { key: 'GRADED', label: `Graded (${counts.GRADED})` },
            { key: 'PROVISIONAL', label: `Provisional (${counts.PROVISIONAL})` },
            { key: 'UNMATCHED', label: `Unmatched (${counts.UNMATCHED})` },
            { key: 'PENDING', label: `Pending (${counts.PENDING})` },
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

      {/* Results table */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        {filteredResponses.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            No {filter === 'ALL' ? '' : filter.toLowerCase() + ' '}responses yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs font-medium text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3">Student / Email</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">MU Grade</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredResponses.map((row) => (
                  <tr key={row.id} className="hover:bg-muted/30 transition">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">
                        {row.user?.name || (row.status === 'UNMATCHED' ? 'Unmatched Submission' : 'Unknown Student')}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {row.user?.email || row.email || 'No email provided'}
                      </div>
                      {row.matchReason && (
                        <div className="text-xs text-destructive mt-0.5">
                          {MATCH_REASON_LABELS[row.matchReason] ?? row.matchReason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {row.score !== null && row.total !== null
                        ? `${row.score} / ${row.total}`
                        : 'Pending'}
                    </td>
                    <td className="px-4 py-3">
                      {row.percentage !== null && row.gradeLetter ? (
                        <div>
                          <span className="font-semibold text-foreground">
                            {row.percentage}% · {row.gradeLetter}
                          </span>
                          <span className="text-xs text-muted-foreground ml-1">
                            ({row.gradePoints ?? 0} pts)
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      <div>{formatDate(row.submittedAt)}</div>
                      {row.syncedAt && (
                        <div className="opacity-75">Synced {formatDate(row.syncedAt)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {row.status === 'UNMATCHED' ? (
                        <Button
                          size="sm"
                          onClick={() => openAssign(row)}
                          className="inline-flex items-center gap-1"
                        >
                          <UserCheck className="w-3.5 h-3.5" /> Assign
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">Matched</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Assign Unmatched Response Panel */}
      {assigningRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-response-title"
        >
          <div className="bg-card rounded-xl border border-border max-w-md w-full p-6 space-y-4 shadow-xl">
            <div>
              <h2 id="assign-response-title" className="text-lg font-semibold text-foreground">
                Assign Unmatched Response
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Response ID: <code className="bg-muted px-1 rounded">{assigningRow.responseId}</code>
                {assigningRow.score !== null && assigningRow.total !== null && (
                  <> · Score: {assigningRow.score}/{assigningRow.total}</>
                )}
              </p>
            </div>

            {assignError && (
              <div className="p-2.5 rounded-lg bg-destructive/10 text-destructive text-xs">
                {assignError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label htmlFor="assignStudentSelect" className="block text-sm font-medium text-foreground mb-1">
                  Select Student
                </label>
                <select
                  id="assignStudentSelect"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full px-3 py-2 border border-control-border rounded-lg bg-white dark:bg-muted text-foreground text-sm"
                >
                  <option value="">Choose a student…</option>
                  {students.map((s) => (
                    <option key={s.clerkId} value={s.clerkId}>
                      {s.name ? `${s.name} (${s.email})` : s.email}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="assignStudentEmail" className="block text-sm font-medium text-foreground mb-1">
                  Or Match by Student Email
                </label>
                <Input
                  id="assignStudentEmail"
                  type="email"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  placeholder="student@example.com"
                  disabled={Boolean(selectedUserId)}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                onClick={() => setAssigningRow(null)}
                disabled={assigning}
              >
                Cancel
              </Button>
              <Button onClick={handleAssign} disabled={assigning}>
                {assigning ? 'Assigning…' : 'Confirm Assignment'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Apps Script Setup Guide */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSetupGuide((v) => !v)}
          className="w-full flex items-center justify-between px-5 py-3.5 text-left text-sm font-medium text-foreground hover:bg-muted/40 transition"
        >
          <span className="inline-flex items-center gap-2">
            <Info className="w-4 h-4 text-primary" />
            Google Apps Script Sync Setup Steps
          </span>
          {showSetupGuide ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </button>
        {showSetupGuide && (
          <div className="px-5 pb-5 pt-1 text-sm text-muted-foreground space-y-3 border-t border-border">
            <ol className="list-decimal list-inside space-y-1.5">
              <li>
                In your Google Form, enable quiz grading and add a short-answer field named{' '}
                <strong className="text-foreground">Student token</strong>.
              </li>
              <li>
                Click <strong className="text-foreground">⋮ → Get pre-filled link</strong>, enter a
                placeholder in <strong className="text-foreground">Student token</strong>, and paste
                that link in the assessment settings so <code className="bg-muted px-1 rounded">entry.&lt;id&gt;</code> is saved.
              </li>
              <li>
                Set <code className="bg-muted px-1 rounded">GOOGLE_FORMS_WEBHOOK_SECRET</code> (and
                optionally <code className="bg-muted px-1 rounded">GOOGLE_FORMS_TOKEN_SECRET</code>)
                in your deployment environment variables.
              </li>
              <li>
                Configure your Apps Script trigger to sign each JSON payload (with a fresh ISO{' '}
                <code className="bg-muted px-1 rounded">sentAt</code> timestamp within 5 minutes)
                using HMAC-SHA256 in the <code className="bg-muted px-1 rounded">x-signature</code>{' '}
                header and POST to:
                <ul className="list-disc list-inside ml-5 mt-1 space-y-0.5 font-mono text-xs text-foreground">
                  <li>/api/integrations/google-forms/forms</li>
                  <li>/api/integrations/google-forms/results</li>
                </ul>
              </li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
