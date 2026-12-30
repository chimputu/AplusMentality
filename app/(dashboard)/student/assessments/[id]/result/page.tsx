export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { notFound } from 'next/navigation';
import { getAttemptResult } from '@/lib/actions/attempts';
import { prisma } from '@/lib/prisma';
import { gradeAnswer, type QuestionOption } from '@/lib/assessment/grader';
import { gapToPass, gradeForPercent, MU_PASS_MARK, toPercent } from '@/lib/grading/mu-scale';
import {
  computeTopicMastery,
  type GradedQuestionOutcome,
  type StudyVideoResource,
} from '@/lib/study/topic-mastery';
import { TopicMasteryCard } from '@/components/study/TopicMasteryCard';
import { SaveFlashcardButton } from '@/components/study/SaveFlashcardButton';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle,
  Clock,
  Lightbulb,
  Lock,
  RotateCcw,
  XCircle,
} from 'lucide-react';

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

function resolveMatchingPairs(raw: unknown): Array<{ left: string; right: string }> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const pairs: Array<{ left: string; right: string }> = [];
  for (const item of raw) {
    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      if (typeof obj.left === 'string' && typeof obj.right === 'string') {
        pairs.push({ left: obj.left, right: obj.right });
      }
    }
  }
  return pairs.length > 0 ? pairs : undefined;
}

function formatOptionLabel(optionId: string, options: QuestionOption[]): string {
  const match = options.find((o) => o.id === optionId);
  if (match) return match.text;
  if (optionId === 'true') return 'True';
  if (optionId === 'false') return 'False';
  return optionId;
}

function formatMarks(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '');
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

  const { attempt, assessment, answers, normalizedByQuestion, showAnswers } = data;
  const questions = [...assessment.questions].sort((a, b) => a.order - b.order);

  const isPending = attempt.passed === null;
  const totalPoints =
    attempt.totalPoints !== null && attempt.totalPoints > 0
      ? attempt.totalPoints
      : questions.reduce((sum, q) => sum + q.points, 0);

  const roundedPercent =
    !isPending && attempt.score !== null && totalPoints > 0
      ? toPercent(attempt.score, totalPoints)
      : !isPending && attempt.percentage !== null
        ? Math.floor(attempt.percentage + 0.5)
        : null;

  const band = roundedPercent !== null ? gradeForPercent(roundedPercent) : null;
  const passThreshold = assessment.passMarkOverride ? assessment.passingScore : MU_PASS_MARK;
  const pctNeededToPass =
    !isPending && roundedPercent !== null
      ? assessment.passMarkOverride
        ? Math.max(0, passThreshold - roundedPercent)
        : gapToPass(roundedPercent)
      : 0;
  const minMarksToPass = Math.ceil((passThreshold / 100) * totalPoints);
  const marksNeededToPass =
    !isPending && attempt.score !== null ? Math.max(0, minMarksToPass - attempt.score) : 0;

  const formatTime = (seconds: number | null) => {
    if (!seconds) return '—';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  // Pre-compute per-question breakdown so we can also list topics to revise in the fail banner
  const breakdown = questions.map((q) => {
    const answer = answers[q.id];
    const manualRecord = normalizedByQuestion?.[q.id];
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
    const matchingPairs = resolveMatchingPairs(qRecord.matchingPairs);
    const matchingAnswer = resolveMatchingPairs(
      (answer as unknown as { matchingAnswer?: unknown } | undefined)?.matchingAnswer,
    );

    const isManualType = q.type === 'ESSAY' || q.type === 'FILE_UPLOAD';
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
            matchingPairs,
          },
          {
            ...(answer ?? {}),
            matchingAnswer,
          },
        )
      : null;

    const correctOptionText =
      (correctId ? formatOptionLabel(correctId, options) : null) ??
      options.find((o) => o.isCorrect)?.text ??
      correctText ??
      (acceptedAnswers && acceptedAnswers.length > 0 ? acceptedAnswers.join(' / ') : null) ??
      (correctNumber !== undefined
        ? tolerance && tolerance > 0
          ? `${correctNumber} (±${tolerance})`
          : String(correctNumber)
        : null) ??
      (matchingPairs ? matchingPairs.map((p) => `${p.left} → ${p.right}`).join('; ') : null);

    const studentAnswerText = answer?.selectedOptionId
      ? formatOptionLabel(answer.selectedOptionId, options)
      : answer?.textAnswer
        ? answer.textAnswer
        : answer?.numericAnswer !== undefined && answer?.numericAnswer !== null
          ? String(answer.numericAnswer)
          : matchingAnswer
            ? matchingAnswer.map((p) => `${p.left} → ${p.right}`).join('; ')
            : 'No answer';

    return {
      q,
      isManualType,
      grade,
      manualPointsEarned: manualRecord?.pointsEarned ?? null,
      manualFeedback: manualRecord?.feedback ?? null,
      explanation,
      correctOptionText,
      studentAnswerText,
    };
  });

  const topicsToRevise = showAnswers
    ? breakdown
        .filter((item) => item.grade !== null && !item.grade.isCorrect)
        .map((item) => `${item.q.type.replace(/_/g, ' ')}: ${item.q.prompt}`)
    : [];

  let topicMasterySummaries: ReturnType<typeof computeTopicMastery> = [];
  if (showAnswers && !isPending && breakdown.length > 0) {
    const courseId = (assessment as unknown as { courseId?: string | null }).courseId ?? null;
    let videoResources: StudyVideoResource[] = [];
    if (courseId) {
      const videoLessons = await prisma.lesson
        .findMany({
          where: {
            module: { courseId },
            videoId: { not: null },
          },
          select: {
            id: true,
            title: true,
            module: { select: { title: true } },
          },
          orderBy: { order: 'asc' },
          take: 25,
        })
        .catch(() => []);
      videoResources = videoLessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        href: `/student/courses/${courseId}?lesson=${lesson.id}`,
        topicTags: lesson.module?.title ? [lesson.module.title] : [],
      }));
    }

    const outcomes: GradedQuestionOutcome[] = breakdown.map((item) => {
      const qRecord = item.q as unknown as Record<string, unknown>;
      const rawTags = qRecord.tags;
      const firstTag =
        Array.isArray(rawTags) && typeof rawTags[0] === 'string' && rawTags[0].trim().length > 0
          ? rawTags[0].trim()
          : null;
      const isCorrect = item.isManualType
        ? (item.manualPointsEarned ?? 0) >= item.q.points * 0.5
        : Boolean(item.grade?.isCorrect);
      return {
        questionId: item.q.id,
        topic: firstTag ?? assessment.title,
        isCorrect,
      };
    });

    topicMasterySummaries = computeTopicMastery(outcomes, videoResources);
  }

  const gradeColor =
    isPending || roundedPercent === null
      ? 'text-muted-foreground'
      : attempt.passed
        ? roundedPercent >= 76
          ? 'text-success'
          : 'text-primary'
        : 'text-destructive';

  return (
    <div className="max-w-narrow mx-auto space-y-6">
      <Link
        href="/student/assessments"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Assessments
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-foreground">
          {assessment.title} — Results
        </h1>
        {!isPending && (
          <Link
            href={`/student/assessments/${assessment.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-muted transition"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Retake
          </Link>
        )}
      </div>

      {/* Pending review notice */}
      {isPending && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <Clock className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold">Pending review</p>
            <p className="text-xs">
              This attempt includes manually marked questions (essay or file upload). Your final score, percentage, grade, and pass/fail status will appear once a marker reviews it.
            </p>
          </div>
        </div>
      )}

      {/* Below pass mark banner */}
      {!isPending && attempt.passed === false && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/5 p-5 space-y-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-destructive mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-destructive">
                Pass mark not reached ({passThreshold}% required)
              </h2>
              <p className="text-sm text-foreground">
                You scored{' '}
                <span className="font-semibold">
                  {formatMarks(attempt.score ?? 0)}/{formatMarks(totalPoints)} ({roundedPercent}%, Grade {band?.grade ?? '—'})
                </span>
                . You need{' '}
                <span className="font-semibold">{pctNeededToPass} percentage point{pctNeededToPass === 1 ? '' : 's'}</span>
                {marksNeededToPass > 0 && (
                  <>
                    {' '}({formatMarks(marksNeededToPass)} more mark{marksNeededToPass === 1 ? '' : 's'})
                  </>
                )}{' '}
                to pass.
              </p>
            </div>
          </div>

          {topicsToRevise.length > 0 && (
            <div className="ml-8 space-y-1.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <BookOpen className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                Topics to revise:
              </p>
              <ul className="list-disc pl-5 space-y-0.5 text-xs text-muted-foreground">
                {topicsToRevise.map((topic, idx) => (
                  <li key={idx}>{topic}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="ml-8 pt-1">
            <Link
              href={`/student/assessments/${assessment.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90 transition"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retake Assessment
            </Link>
          </div>
        </div>
      )}

      {/* Score card */}
      <div className="bg-card rounded-xl border border-border p-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Score</p>
            <p className={`text-2xl font-bold ${gradeColor}`}>
              {isPending ? 'Pending' : `${formatMarks(attempt.score ?? 0)}/${formatMarks(totalPoints)}`}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Percentage</p>
            <p className={`text-2xl font-bold ${gradeColor}`}>
              {!isPending && roundedPercent !== null ? `${roundedPercent}%` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Grade / Points</p>
            <p className="text-2xl font-bold text-foreground">
              {!isPending && band ? `${attempt.gradeLetter ?? band.grade} (${attempt.gradePoints ?? band.points})` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Status</p>
            <p className="flex items-center gap-1 text-sm pt-1">
              {isPending ? (
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
                  <Clock className="w-4 h-4" aria-hidden="true" /> Pending review
                </span>
              ) : attempt.passed ? (
                <span className="inline-flex items-center gap-1 text-success font-medium">
                  <CheckCircle className="w-4 h-4" aria-hidden="true" /> Passed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-destructive font-medium">
                  <XCircle className="w-4 h-4" aria-hidden="true" /> Not passed
                </span>
              )}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Time</p>
            <p className="flex items-center gap-1 text-sm text-foreground pt-1">
              <Clock className="w-4 h-4" aria-hidden="true" />
              {formatTime(attempt.timeSpent)}
            </p>
          </div>
        </div>

        {attempt.feedback && (
          <div className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-sm text-foreground">
            <p className="text-xs font-semibold text-muted-foreground mb-1">Marker Feedback</p>
            <p className="whitespace-pre-wrap">{attempt.feedback}</p>
          </div>
        )}
      </div>

      {!showAnswers && (
        <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          Answer keys and explanations are not yet released for this assessment.
        </div>
      )}

      {topicMasterySummaries.length > 0 && (
        <TopicMasteryCard
          summaries={topicMasterySummaries}
          title="Topic mastery & revision videos"
        />
      )}

      {/* Per-question revision breakdown */}
      <div className="space-y-4">
        <h2 className="font-semibold text-foreground">Question Breakdown</h2>
        {breakdown.map(({ q, isManualType, grade, manualPointsEarned, manualFeedback, explanation, correctOptionText, studentAnswerText }, i) => (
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
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-medium text-muted-foreground">
                  {i + 1}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">{q.prompt}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {q.type.replace(/_/g, ' ')} •{' '}
                    {isManualType && !isPending && manualPointsEarned !== null
                      ? `${formatMarks(manualPointsEarned)}/${formatMarks(q.points)} mark${q.points === 1 ? '' : 's'}`
                      : showAnswers && grade !== null
                        ? `${formatMarks(grade.pointsEarned)}/${formatMarks(q.points)} mark${q.points === 1 ? '' : 's'}`
                        : `${formatMarks(q.points)} mark${q.points === 1 ? '' : 's'}`}
                  </p>
                </div>
              </div>

              {isManualType && isPending ? (
                <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Pending review
                </span>
              ) : showAnswers ? (
                grade === null ? (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {isPending ? 'Pending review' : 'Manually marked'}
                  </span>
                ) : grade.isCorrect ? (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-700 dark:bg-green-950/60 dark:text-green-300">
                    <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Correct
                  </span>
                ) : grade.pointsEarned > 0 ? (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Partial
                  </span>
                ) : (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Incorrect
                  </span>
                )
              ) : null}
            </div>

            <div className="ml-9 space-y-2">
              <div className="text-sm">
                <span className="text-muted-foreground">Your answer: </span>
                <span className="text-foreground font-medium">{studentAnswerText}</span>
              </div>
              {showAnswers && correctOptionText && (
                <div className="text-sm">
                  <span className="text-muted-foreground">Correct answer: </span>
                  <span className="text-success font-medium">{correctOptionText}</span>
                </div>
              )}
              {manualFeedback && !isPending && (
                <div className="mt-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-foreground">
                  <span className="font-semibold">Marker feedback: </span>
                  <span className="whitespace-pre-wrap">{manualFeedback}</span>
                </div>
              )}
              {showAnswers && explanation && (
                <div className="mt-2 flex items-start gap-2 rounded-lg bg-muted/70 p-3 text-xs text-foreground">
                  <Lightbulb className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" aria-hidden="true" />
                  <span>{explanation}</span>
                </div>
              )}
              {showAnswers && !isPending && grade !== null && !grade.isCorrect && correctOptionText && (
                <SaveFlashcardButton
                  topic={(() => {
                    const qRecord = q as unknown as Record<string, unknown>;
                    const rawTags = qRecord.tags;
                    return Array.isArray(rawTags) && typeof rawTags[0] === 'string' && rawTags[0].trim().length > 0
                      ? rawTags[0].trim()
                      : assessment.title;
                  })()}
                  front={q.prompt}
                  back={explanation ? `${correctOptionText}\n\n${explanation}` : correctOptionText}
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
