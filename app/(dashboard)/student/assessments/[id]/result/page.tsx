export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { notFound } from 'next/navigation';
import { getAttemptResult } from '@/lib/actions/attempts';
import { gradeAnswer, type QuestionOption } from '@/lib/assessment/grader';
import Link from 'next/link';
import { ArrowLeft, Clock, CheckCircle, XCircle, Lightbulb, Lock } from 'lucide-react';

function resolveOptionList(question: {
  options?: unknown;
  questionOptions?: Array<{ id: string; text: string; isCorrect?: boolean }>;
}): QuestionOption[] {
  if (Array.isArray(question.options) && question.options.length > 0) {
    const parsed: QuestionOption[] = [];
    for (const item of question.options) {
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        if (typeof obj.id === 'string') {
          parsed.push({
            id: obj.id,
            text: typeof obj.text === 'string' ? obj.text : typeof obj.label === 'string' ? obj.label : obj.id,
            isCorrect: Boolean(obj.isCorrect),
          });
        }
      }
    }
    if (parsed.length > 0) return parsed;
  }
  if (Array.isArray(question.questionOptions) && question.questionOptions.length > 0) {
    return question.questionOptions.map((o) => ({
      id: o.id,
      text: o.text,
      isCorrect: Boolean(o.isCorrect),
    }));
  }
  return [];
}

function formatOptionLabel(optionId: string, options: QuestionOption[]): string {
  const match = options.find((o) => o.id === optionId);
  if (match) return match.text;
  if (optionId === 'true') return 'True';
  if (optionId === 'false') return 'False';
  return optionId;
}

export default async function AssessmentResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ attemptId?: string }>;
}) {
  await requireAuth(['STUDENT']);

  await params;
  const sp = searchParams ? await searchParams : {};
  const attemptId = sp.attemptId;
  if (!attemptId) notFound();

  const data = await getAttemptResult(attemptId).catch((): null => null);
  if (!data) notFound();

  const { attempt, assessment, answers, showAnswers } = data;
  const questions = [...assessment.questions].sort((a, b) => a.order - b.order);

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
        href="/student/assessments"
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
              {attempt.passed === null ? (
                <span className="text-amber-600 dark:text-amber-400 font-medium">
                  Pending grading
                </span>
              ) : attempt.passed ? (
                <span className="inline-flex items-center gap-1 text-success font-medium">
                  <CheckCircle className="w-4 h-4" /> Passed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-destructive font-medium">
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

      {!showAnswers && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          Answer keys and explanations are not yet released for this assessment.
        </div>
      )}

      {/* Per-question revision breakdown */}
      <div className="space-y-4">
        <h2 className="font-semibold text-foreground">Question Breakdown</h2>
        {questions.map((q, i) => {
          const answer = answers[q.id];
          const options = resolveOptionList(q);
          const qRecord = q as unknown as Record<string, unknown>;
          const correctId = typeof qRecord.correctId === 'string' ? qRecord.correctId : undefined;
          const correctText = typeof qRecord.correctText === 'string' ? qRecord.correctText : undefined;
          const acceptedAnswers = Array.isArray(qRecord.acceptedAnswers)
            ? qRecord.acceptedAnswers.filter((a): a is string => typeof a === 'string')
            : undefined;
          const correctNumber = typeof qRecord.correctNumber === 'number' ? qRecord.correctNumber : undefined;
          const tolerance = typeof qRecord.tolerance === 'number' ? qRecord.tolerance : undefined;
          const explanation = typeof qRecord.explanation === 'string' ? qRecord.explanation : undefined;

          const grade = showAnswers
            ? gradeAnswer(
                {
                  type: q.type === 'IMAGE_CHOICE' ? 'MULTIPLE_CHOICE' : q.type,
                  points: q.points,
                  correctOptionId: correctId,
                  acceptedAnswers: acceptedAnswers ?? (correctText ? [correctText] : undefined),
                  correctNumber,
                  tolerance,
                  options: options.length > 0 ? options : undefined,
                },
                answer ?? {},
              )
            : null;

          const correctOptionText =
            (correctId ? formatOptionLabel(correctId, options) : null) ??
            options.find((o) => o.isCorrect)?.text ??
            correctText ??
            (acceptedAnswers && acceptedAnswers.length > 0 ? acceptedAnswers.join(' / ') : null) ??
            (correctNumber !== undefined ? String(correctNumber) : null);

          const studentAnswerText = answer?.selectedOptionId
            ? formatOptionLabel(answer.selectedOptionId, options)
            : answer?.textAnswer
              ? answer.textAnswer
              : answer?.numericAnswer !== undefined
                ? String(answer.numericAnswer)
                : 'No answer';

          return (
            <div
              key={q.id}
              className={`bg-card rounded-xl border p-5 ${
                showAnswers && grade
                  ? grade.isCorrect
                    ? 'border-green-200 dark:border-green-900/60'
                    : 'border-red-200 dark:border-red-900/60'
                  : 'border-border'
              }`}
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-start gap-3">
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
                {showAnswers && (
                  grade === null ? (
                    <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      Pending review
                    </span>
                  ) : grade.isCorrect ? (
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-700 dark:bg-green-950/60 dark:text-green-300">
                      <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Correct
                    </span>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Incorrect
                    </span>
                  )
                )}
              </div>

              <div className="ml-9 space-y-2">
                <div className="text-sm">
                  <span className="text-muted-foreground">Your answer: </span>
                  <span className="text-foreground font-medium">{studentAnswerText}</span>
                </div>
                {showAnswers && correctOptionText && (!grade || !grade.isCorrect) && (
                  <div className="text-sm">
                    <span className="text-muted-foreground">Correct answer: </span>
                    <span className="text-success font-medium">{correctOptionText}</span>
                  </div>
                )}
                {showAnswers && explanation && (
                  <div className="mt-2 flex items-start gap-2 rounded-lg bg-muted/70 p-3 text-xs text-foreground">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                    <span>{explanation}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
