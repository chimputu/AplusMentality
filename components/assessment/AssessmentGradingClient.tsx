'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CheckCircle,
  Clock,
  Download,
  FileText,
  Loader2,
  PenLine,
  User,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { gradeForPercent, toPercent } from '@/lib/grading/mu-scale';
import { formatDate } from '@/lib/date-format';

export interface GradingQuestion {
  id: string;
  order: number;
  type: string;
  prompt: string;
  points: number;
}

export interface GradingAnswer {
  questionId: string;
  selectedOptionId: string | null;
  textAnswer: string | null;
  numericAnswer: number | null;
  pointsEarned: number | null;
  feedback: string | null;
}

export interface GradingAttempt {
  id: string;
  attemptNumber: number;
  studentName: string;
  studentEmail: string;
  score: number | null;
  totalPoints: number | null;
  percentage: number | null;
  gradeLetter: string | null;
  gradePoints: number | null;
  passed: boolean | null;
  feedback: string | null;
  submittedAt: string | null;
  gradedAt: string | null;
  answers: GradingAnswer[];
}

interface Props {
  assessmentId: string;
  assessmentTitle: string;
  backHref: string;
  backLabel: string;
  totalMarks: number;
  manualQuestions: GradingQuestion[];
  allQuestions: GradingQuestion[];
  initialAttempts: GradingAttempt[];
}

export function AssessmentGradingClient({
  assessmentId,
  assessmentTitle,
  backHref,
  backLabel,
  totalMarks,
  manualQuestions,
  allQuestions,
  initialAttempts,
}: Props) {
  const router = useRouter();
  const [attempts, setAttempts] = useState<GradingAttempt[]>(initialAttempts);
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [draftScore, setDraftScore] = useState<string>('');
  const [draftFeedback, setDraftFeedback] = useState<string>('');
  const [questionMarks, setQuestionMarks] = useState<Record<string, string>>({});
  const [questionFeedback, setQuestionFeedback] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const activeAttempt = attempts.find((a) => a.id === activeAttemptId) ?? null;

  const pendingCount = attempts.filter((a) => a.passed === null).length;
  const gradedAttempts = attempts.filter((a) => a.percentage !== null && a.passed !== null);
  const avgPercent =
    gradedAttempts.length > 0
      ? Math.floor(
          gradedAttempts.reduce((sum, a) => sum + (a.percentage ?? 0), 0) /
            gradedAttempts.length +
            0.5,
        )
      : null;

  const openMarker = (attempt: GradingAttempt) => {
    setActiveAttemptId(attempt.id);
    setDraftScore(attempt.score !== null ? String(attempt.score) : '');
    setDraftFeedback(attempt.feedback ?? '');
    const initialQMarks: Record<string, string> = {};
    const initialQFeedback: Record<string, string> = {};
    for (const q of manualQuestions) {
      const existing = attempt.answers.find((ans) => ans.questionId === q.id);
      initialQMarks[q.id] =
        existing?.pointsEarned !== null && existing?.pointsEarned !== undefined
          ? String(existing.pointsEarned)
          : '';
      initialQFeedback[q.id] = existing?.feedback ?? '';
    }
    setQuestionMarks(initialQMarks);
    setQuestionFeedback(initialQFeedback);
  };

  const getAutoGradedSubtotal = (attempt: GradingAttempt): number => {
    const manualIds = new Set(manualQuestions.map((q) => q.id));
    return attempt.answers
      .filter((ans) => !manualIds.has(ans.questionId))
      .reduce((sum, ans) => sum + (ans.pointsEarned ?? 0), 0);
  };

  const recomputeTotalFromQuestions = (nextMarks: Record<string, string>, attempt: GradingAttempt) => {
    const autoSubtotal = getAutoGradedSubtotal(attempt);
    let manualSum = 0;
    for (const q of manualQuestions) {
      const val = parseFloat(nextMarks[q.id] ?? '');
      if (Number.isFinite(val) && val >= 0) {
        manualSum += val;
      }
    }
    const sum = Math.floor(autoSubtotal + manualSum + 0.5);
    setDraftScore(String(sum));
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAttempt) return;

    const total = activeAttempt.totalPoints && activeAttempt.totalPoints > 0
      ? activeAttempt.totalPoints
      : totalMarks;

    const hasManual = manualQuestions.length > 0;
    const questionMarksPayload: Array<{ questionId: string; pointsEarned: number; feedback: string | null }> = [];

    if (hasManual) {
      for (const q of manualQuestions) {
        const raw = questionMarks[q.id];
        if (raw === undefined || raw.trim() === '') {
          toast.error(`Enter a mark (0–${q.points}) for Q${q.order + 1}.`);
          return;
        }
        const qVal = parseFloat(raw);
        if (!Number.isFinite(qVal) || qVal < 0 || qVal > q.points) {
          toast.error(`Marks for "${q.prompt.slice(0, 40)}" must be between 0 and ${q.points}.`);
          return;
        }
        questionMarksPayload.push({
          questionId: q.id,
          pointsEarned: qVal,
          feedback: (questionFeedback[q.id] ?? '').trim() || null,
        });
      }
    }

    const numericScore = hasManual
      ? Math.floor(
          getAutoGradedSubtotal(activeAttempt) +
            questionMarksPayload.reduce((sum, item) => sum + item.pointsEarned, 0) +
            0.5,
        )
      : parseFloat(draftScore);

    if (!Number.isFinite(numericScore) || numericScore < 0) {
      toast.error('Score must be 0 or greater.');
      return;
    }
    if (total > 0 && numericScore > total) {
      toast.error(`Score (${numericScore}) cannot exceed total marks (${total}).`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/assessments/${encodeURIComponent(assessmentId)}/submissions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: activeAttempt.id,
          ...(hasManual ? { questionMarks: questionMarksPayload } : { score: numericScore, total }),
          feedback: draftFeedback.trim() || null,
          mode: 'NATIVE',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save grade');
      }

      const savedScore = data.score ?? numericScore;
      const savedTotal = data.totalPoints ?? total;
      const savedPct = data.percentage ?? toPercent(savedScore, savedTotal);
      const savedBand = gradeForPercent(savedPct);

      setAttempts((prev) =>
        prev.map((a) => {
          if (a.id !== activeAttempt.id) return a;
          const updatedAnswers = hasManual
            ? [
                ...a.answers.filter((ans) => !questionMarksPayload.some((qm) => qm.questionId === ans.questionId)),
                ...questionMarksPayload.map((qm) => {
                  const prevAns = a.answers.find((ans) => ans.questionId === qm.questionId);
                  return {
                    questionId: qm.questionId,
                    selectedOptionId: prevAns?.selectedOptionId ?? null,
                    textAnswer: prevAns?.textAnswer ?? null,
                    numericAnswer: prevAns?.numericAnswer ?? null,
                    pointsEarned: qm.pointsEarned,
                    feedback: qm.feedback,
                  };
                }),
              ]
            : a.answers;

          return {
            ...a,
            score: savedScore,
            totalPoints: savedTotal,
            percentage: savedPct,
            gradeLetter: data.gradeLetter ?? savedBand.grade,
            gradePoints: data.gradePoints ?? savedBand.points,
            passed: data.passed ?? null,
            feedback: data.feedback ?? (draftFeedback.trim() || null),
            gradedAt: data.gradedAt ?? new Date().toISOString(),
            answers: updatedAnswers,
          };
        }),
      );
      toast.success('Grade saved and updated everywhere.');
      setActiveAttemptId(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save grade');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            {backLabel}
          </Link>
          <h1 className="text-2xl font-bold text-foreground">
            Grade: {assessmentTitle}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`/api/export/gradebook?assessmentId=${encodeURIComponent(assessmentId)}&format=csv`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </a>
          <a
            href={`/api/export/gradebook?assessmentId=${encodeURIComponent(assessmentId)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export PDF
          </a>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground mb-1">Total Submissions</p>
          <p className="text-2xl font-bold text-foreground">{attempts.length}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground mb-1">Pending Review</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{pendingCount}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground mb-1">Manual Questions</p>
          <p className="text-2xl font-bold text-foreground">{manualQuestions.length}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground mb-1">Avg Score</p>
          <p className="text-2xl font-bold text-foreground">
            {avgPercent !== null ? `${avgPercent}%` : '—'}
          </p>
        </div>
      </div>

      {/* Attempts table */}
      {attempts.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-xl border border-border">
          <FileText className="mx-auto h-10 w-10 text-muted-foreground mb-3" aria-hidden="true" />
          <h3 className="text-lg font-medium text-foreground mb-2">No submissions yet</h3>
          <p className="text-sm text-muted-foreground">
            Submissions will appear here when students complete the assessment.
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          {/* Mobile cards */}
          <div className="divide-y divide-border md:hidden">
            {attempts.map((attempt) => {
              const total = attempt.totalPoints ?? totalMarks;
              const pct =
                attempt.passed !== null && attempt.score !== null && total > 0
                  ? toPercent(attempt.score, total)
                  : attempt.percentage !== null && attempt.passed !== null
                    ? Math.floor(attempt.percentage + 0.5)
                    : null;
              const band = pct !== null ? gradeForPercent(pct) : null;
              const gradeLetter = attempt.passed !== null ? (attempt.gradeLetter ?? band?.grade ?? '—') : '—';

              return (
                <div key={attempt.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">{attempt.studentName}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {attempt.studentEmail} · Attempt #{attempt.attemptNumber}
                      </p>
                    </div>
                    {attempt.passed === null ? (
                      <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        Pending
                      </span>
                    ) : attempt.passed ? (
                      <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-success-bg text-success dark:text-green-300">
                        Passed
                      </span>
                    ) : (
                      <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-destructive/10 text-destructive dark:text-red-300">
                        Failed
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="text-xs text-muted-foreground space-x-2 tabular-nums">
                      <span className="text-sm font-semibold text-foreground">
                        {attempt.passed === null ? 'Pending' : `${attempt.score ?? '—'}/${total}`}
                      </span>
                      {pct !== null && (
                        <span className={pct >= 50 ? 'text-success font-medium' : 'text-destructive font-medium'}>
                          {pct}% ({gradeLetter})
                        </span>
                      )}
                      {attempt.submittedAt && <span>{formatDate(attempt.submittedAt)}</span>}
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => openMarker(attempt)}>
                      <PenLine className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      Mark
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">Student</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">Attempt</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">Score</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">%</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">Grade</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">Points</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">Submitted</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">Status</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground uppercase">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {attempts.map((attempt) => {
                  const total = attempt.totalPoints ?? totalMarks;
                  const pct =
                    attempt.passed !== null && attempt.score !== null && total > 0
                      ? toPercent(attempt.score, total)
                      : attempt.percentage !== null && attempt.passed !== null
                        ? Math.floor(attempt.percentage + 0.5)
                        : null;
                  const band = pct !== null ? gradeForPercent(pct) : null;

                  return (
                    <tr key={attempt.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                          <div>
                            <p className="font-medium text-foreground">{attempt.studentName}</p>
                            <p className="text-xs text-muted-foreground">{attempt.studentEmail}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">#{attempt.attemptNumber}</td>
                      <td className="px-4 py-3 text-foreground font-medium">
                        {attempt.passed === null
                          ? 'Pending'
                          : `${attempt.score ?? '—'}/${total}`}
                      </td>
                      <td className="px-4 py-3">
                        {pct !== null ? (
                          <span className={pct >= 50 ? 'text-success font-semibold' : 'text-destructive font-semibold'}>
                            {pct}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-foreground">
                        {attempt.passed !== null ? (attempt.gradeLetter ?? band?.grade ?? '—') : '—'}
                      </td>
                      <td className="px-4 py-3 text-foreground">
                        {attempt.passed !== null ? (attempt.gradePoints ?? band?.points ?? '—') : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {attempt.submittedAt ? formatDate(attempt.submittedAt) : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {attempt.passed === null ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            Pending review
                          </span>
                        ) : attempt.passed ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-success-bg text-success dark:text-green-300">
                            <CheckCircle className="w-3 h-3" aria-hidden="true" />
                            Passed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-destructive/10 text-destructive dark:text-red-300">
                            <XCircle className="w-3 h-3" aria-hidden="true" />
                            Failed
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button type="button" variant="outline" size="sm" onClick={() => openMarker(attempt)}>
                          <PenLine className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                          Mark
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manual marking panel */}
      {activeAttempt && (
        <form
          onSubmit={handleSaveGrade}
          className="rounded-xl border border-primary/40 bg-card p-6 space-y-5 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Marking: {activeAttempt.studentName} (Attempt #{activeAttempt.attemptNumber})
              </h2>
              <p className="text-xs text-muted-foreground">
                Auto-graded subtotal: {getAutoGradedSubtotal(activeAttempt)} · Total marks:{' '}
                {activeAttempt.totalPoints ?? totalMarks}
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setActiveAttemptId(null)}>
              Close
            </Button>
          </div>

          {manualQuestions.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Manual Questions (Essay / File Upload)</h3>
              {manualQuestions.map((q) => {
                const ans = activeAttempt.answers.find((a) => a.questionId === q.id);
                return (
                  <div key={q.id} className="rounded-lg border border-border bg-muted/30 p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          Q{q.order + 1}. {q.prompt}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {q.type.replace(/_/g, ' ')} · Max {q.points} mark{q.points === 1 ? '' : 's'}
                        </p>
                      </div>
                      <div className="w-28 shrink-0">
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                          Marks (0–{q.points})
                        </label>
                        <Input
                          type="number"
                          step="0.5"
                          min={0}
                          max={q.points}
                          value={questionMarks[q.id] ?? ''}
                          onChange={(e) => {
                            const next = { ...questionMarks, [q.id]: e.target.value };
                            setQuestionMarks(next);
                            recomputeTotalFromQuestions(next, activeAttempt);
                          }}
                        />
                      </div>
                    </div>
                    <div className="rounded-md border border-border bg-background p-3 text-sm text-foreground whitespace-pre-wrap">
                      {ans?.textAnswer ? ans.textAnswer : <span className="text-muted-foreground italic">No response submitted.</span>}
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                        Feedback for Q{q.order + 1} (optional)
                      </label>
                      <Textarea
                        value={questionFeedback[q.id] ?? ''}
                        onChange={(e) =>
                          setQuestionFeedback((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Add specific feedback for this response…"
                        rows={2}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {manualQuestions.length > 0
                  ? `Calculated Total Score (auto-summed, max ${activeAttempt.totalPoints ?? totalMarks})`
                  : `Final Total Score (0 – ${activeAttempt.totalPoints ?? totalMarks})`}
              </label>
              <Input
                type="number"
                step="0.5"
                min={0}
                max={activeAttempt.totalPoints ?? totalMarks}
                value={draftScore}
                onChange={(e) => setDraftScore(e.target.value)}
                readOnly={manualQuestions.length > 0}
                className={manualQuestions.length > 0 ? 'bg-muted font-semibold cursor-not-allowed' : ''}
                required
              />
            </div>
            <div className="flex items-end">
              {(() => {
                const total = activeAttempt.totalPoints ?? totalMarks;
                const val = parseFloat(draftScore);
                if (!Number.isFinite(val) || val < 0 || total <= 0 || val > total) {
                  return <p className="text-xs text-muted-foreground">Enter a valid score to preview MU grade.</p>;
                }
                const pct = toPercent(val, total);
                const band = gradeForPercent(pct);
                return (
                  <p className="text-sm font-medium text-foreground">
                    Preview: <span className="font-bold">{pct}%</span> · Grade{' '}
                    <span className="font-bold">{band.grade}</span> · {band.points} pts ·{' '}
                    <span className={band.passed ? 'text-success' : 'text-destructive'}>
                      {band.passed ? 'Pass' : 'Fail'}
                    </span>
                  </p>
                );
              })()}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Feedback (optional)</label>
            <Textarea
              value={draftFeedback}
              onChange={(e) => setDraftFeedback(e.target.value)}
              placeholder="Write constructive feedback for the student…"
              rows={3}
            />
          </div>

          <div className="flex items-center gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
              Save Grade
            </Button>
            <Button type="button" variant="outline" onClick={() => setActiveAttemptId(null)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {/* Manual questions summary */}
      {allQuestions.length > 0 && manualQuestions.length > 0 && !activeAttempt && (
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">Manual Marking Questions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {manualQuestions.map((q) => (
              <div key={q.id} className="bg-card rounded-xl border border-border p-4">
                <p className="text-sm font-medium text-foreground mb-1">
                  Q{q.order + 1}. {q.prompt}
                </p>
                <p className="text-xs text-muted-foreground">
                  {q.type.replace(/_/g, ' ')} · Max {q.points} mark{q.points === 1 ? '' : 's'} · Requires manual review
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
