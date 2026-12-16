export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { notFound } from 'next/navigation';
import { getAttemptResult } from '@/lib/actions/attempts';
import Link from 'next/link';
import { ArrowLeft, Award, Clock, CheckCircle, XCircle } from 'lucide-react';

export default async function AssessmentResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ attemptId?: string }>;
}) {
  await requireAuth(['STUDENT']);

  const { id } = await params;
  const sp = searchParams ? await searchParams : {};
  const attemptId = sp.attemptId;
  if (!attemptId) notFound();

  const data = await getAttemptResult(attemptId).catch((): null => null);
  if (!data) notFound();

  const { attempt, assessment, answers, showAnswers } = data;
  const questions = assessment.questions.sort((a: any, b: any) => a.order - b.order);

  const formatTime = (seconds: number | null) => {
    if (!seconds) return '—';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  const gradeColor =
    attempt.percentage !== null
      ? attempt.percentage >= 80
        ? 'text-success'
        : attempt.percentage >= 50
          ? 'text-primary dark:text-primary'
          : 'text-destructive'
      : 'text-muted-foreground';

  return (
    <div className="max-w-narrow mx-auto">
      <Link
        href="/assessments"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Assessments
      </Link>

      <h1 className="text-2xl font-bold text-foreground mb-6">
        {assessment.title} — Results
      </h1>

      {/* Score card */}
      <div className="bg-card rounded-xl border border-border p-6 mb-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Score</p>
            <p className={`text-2xl font-bold ${gradeColor}`}>
              {attempt.score ?? '—'}/{attempt.totalPoints ?? '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Percentage</p>
            <p className={`text-2xl font-bold ${gradeColor}`}>
              {attempt.percentage !== null ? `${attempt.percentage.toFixed(1)}%` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Status</p>
            <p className="flex items-center gap-1 text-sm">
              {attempt.passed ? (
                <span className="text-success">
                  <CheckCircle className="w-4 h-4" /> Passed
                </span>
              ) : (
                <span className="text-destructive">
                  <XCircle className="w-4 h-4" /> Failed
                </span>
              )}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Time</p>
            <p className="flex items-center gap-1 text-sm text-foreground">
              <Clock className="w-4 h-4" />
              {formatTime(attempt.timeSpent)}
            </p>
          </div>
        </div>
      </div>

      {/* Per-question breakdown */}
      <div className="space-y-4">
        <h2 className="font-semibold text-foreground">Question Breakdown</h2>
        {questions.map((q: any, i: number) => {
          const answer = answers[q.id];
          return (
            <div
              key={q.id}
              className="bg-card rounded-xl border border-border p-5"
            >
              <div className="flex items-start gap-3 mb-3">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-muted dark:bg-gray-700 flex items-center justify-center text-xs font-medium text-muted-foreground">
                  {i + 1}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {q.prompt}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {q.type.replace(/_/g, ' ')} • {q.points} point{q.points > 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              {answer && (
                <div className="ml-9 space-y-2">
                  <div className="text-sm">
                    <span className="text-muted-foreground">Your answer: </span>
                    <span className="text-foreground">
                      {answer.selectedOptionId
                        ? answer.selectedOptionId
                        : answer.textAnswer
                          ? answer.textAnswer
                          : answer.numericAnswer !== undefined
                            ? answer.numericAnswer
                            : 'No answer'}
                    </span>
                  </div>
                  {showAnswers && q.correctText && (
                    <div className="text-sm">
                      <span className="text-muted-foreground">Correct answer: </span>
                      <span className="text-success">{q.correctText}</span>
                    </div>
                  )}
                  {showAnswers && q.explanation && (
                    <div className="text-xs text-muted-foreground mt-2 p-2 bg-muted dark:bg-gray-700/50 rounded">
                      💡 {q.explanation}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
