'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

// Client-side assessment runner with timer, auto-save, real option rendering, and Motion animations
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { startAttempt, saveAnswer, submitAttempt } from '@/lib/actions/attempts';
import { toast } from 'sonner';
import { Clock, ChevronLeft, ChevronRight, CheckCircle, Flag } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import ConfirmModal from '@/components/ui/confirm-modal';

interface RawOption {
  id?: unknown;
  text?: unknown;
  label?: unknown;
}

interface ParsedOption {
  id: string;
  text: string;
}

interface Question {
  id: string;
  type: string;
  prompt: string;
  imageUrl?: string | null;
  options?: unknown;
  matchingLeft?: string[];
  matchingRight?: string[];
  points: number;
  order: number;
}

interface Assessment {
  id: string;
  title: string;
  type: string;
  questions: Question[];
}

interface AssessmentRunnerProps {
  assessment: Assessment;
  attemptId: string | null;
  initialAnswers?: Record<string, Record<string, unknown>>;
  initialRemainingSeconds?: number | null;
  timeLimit: number | null;
}

function parseOptions(question: Question): ParsedOption[] {
  if (Array.isArray(question.options)) {
    const parsed = question.options
      .map((item, idx) => {
        if (typeof item === 'string') {
          return { id: `opt-${idx}`, text: item };
        }
        if (item && typeof item === 'object') {
          const obj = item as RawOption;
          const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id : `opt-${idx}`;
          const text =
            typeof obj.text === 'string'
              ? obj.text
              : typeof obj.label === 'string'
                ? obj.label
                : `Option ${String.fromCharCode(65 + idx)}`;
          return { id, text };
        }
        return null;
      })
      .filter((opt): opt is ParsedOption => opt !== null);

    if (parsed.length > 0) return parsed;
  }

  if (question.type === 'TRUE_FALSE') {
    return [
      { id: 'true', text: 'True' },
      { id: 'false', text: 'False' },
    ];
  }

  return [];
}

function isAnswerFilled(answer: Record<string, unknown> | undefined): boolean {
  if (!answer) return false;
  if (typeof answer.selectedOptionId === 'string' && answer.selectedOptionId.trim() !== '') return true;
  if (typeof answer.textAnswer === 'string' && answer.textAnswer.trim() !== '') return true;
  if (typeof answer.numericAnswer === 'number' && !Number.isNaN(answer.numericAnswer)) return true;
  return false;
}

export default function AssessmentRunner({
  assessment,
  attemptId: initialAttemptId,
  initialAnswers,
  initialRemainingSeconds,
  timeLimit,
}: AssessmentRunnerProps) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const [attemptId, setAttemptId] = useState<string | null>(initialAttemptId);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState<Record<string, Record<string, unknown>>>(initialAnswers ?? {});
  const [flagged, setFlagged] = useState<Set<string>>(() => new Set());
  const [secondsLeft, setSecondsLeft] = useState<number | null>(
    initialRemainingSeconds !== undefined
      ? initialRemainingSeconds
      : timeLimit
        ? timeLimit * 60
        : null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasTimer = secondsLeft !== null && secondsLeft > 0;

  const questions = useMemo(
    () => [...assessment.questions].sort((a, b) => a.order - b.order),
    [assessment.questions],
  );
  const currentQuestion = questions[currentIndex];
  const currentOptions = useMemo(
    () => (currentQuestion ? parseOptions(currentQuestion) : []),
    [currentQuestion],
  );
  const answeredCount = useMemo(
    () => questions.filter((q) => isAnswerFilled(answers[q.id])).length,
    [questions, answers],
  );

  const goToIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(questions.length - 1, nextIndex));
      if (clamped === currentIndex) return;
      setDirection(clamped > currentIndex ? 1 : -1);
      setCurrentIndex(clamped);
    },
    [currentIndex, questions.length],
  );

  // ── Start attempt if needed ──
  useEffect(() => {
    if (!attemptId) {
      startAttempt(assessment.id)
        .then((res) => {
          setAttemptId(res.attemptId);
          if (res.remainingSeconds !== undefined) {
            setSecondsLeft(res.remainingSeconds);
          }
        })
        .catch(() => toast.error('Could not start assessment'));
    }
  }, [attemptId, assessment.id]);

  // ── Timer countdown (interval runs once per active timer instead of recreating every tick) ──
  useEffect(() => {
    if (!hasTimer) return;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [hasTimer]);

  // ── Leave protection ──
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (attemptId && !submitting) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [attemptId, submitting]);

  // ── Cleanup pending save timeout on unmount ──
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, []);

  // ── Auto-save with debounce ──
  const debouncedSave = useCallback(
    (questionId: string, answer: Record<string, unknown>) => {
      if (!attemptId) return;
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

      setSaving(questionId);
      saveTimeoutRef.current = setTimeout(async () => {
        try {
          await saveAnswer({ attemptId, questionId, ...answer });
        } catch {
          toast.error('Failed to save answer');
        } finally {
          setSaving(null);
        }
      }, 600);
    },
    [attemptId],
  );

  // ── Handle answer change ──
  const handleAnswer = useCallback(
    (field: string, value: unknown) => {
      if (!currentQuestion) return;
      const newAnswer = { ...answers[currentQuestion.id], [field]: value };
      setAnswers((prev) => ({ ...prev, [currentQuestion.id]: newAnswer }));
      debouncedSave(currentQuestion.id, newAnswer);
    },
    [answers, currentQuestion, debouncedSave],
  );

  // ── Flag question for review ──
  const toggleFlag = useCallback((questionId: string) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) {
        next.delete(questionId);
      } else {
        next.add(questionId);
      }
      return next;
    });
  }, []);

  // ── Desktop keyboard shortcuts (ArrowLeft/Right, 1-6, f) ──
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (showSubmitConfirm || submitting || !currentQuestion) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToIndex(currentIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToIndex(currentIndex - 1);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFlag(currentQuestion.id);
      } else if (/^[1-6]$/.test(e.key)) {
        const optionIdx = parseInt(e.key, 10) - 1;
        if (
          (currentQuestion.type === 'MULTIPLE_CHOICE' || currentQuestion.type === 'TRUE_FALSE') &&
          currentOptions[optionIdx]
        ) {
          e.preventDefault();
          handleAnswer('selectedOptionId', currentOptions[optionIdx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, currentOptions, currentQuestion, goToIndex, handleAnswer, showSubmitConfirm, submitting, toggleFlag]);

  // ── Submit ──
  const performSubmit = async () => {
    if (!attemptId || submitting) return;
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }

    setSubmitting(true);
    try {
      // Flush current question answer before grading so recent changes are never dropped
      if (currentQuestion && answers[currentQuestion.id]) {
        await saveAnswer({ attemptId, questionId: currentQuestion.id, ...answers[currentQuestion.id] }).catch(() => {
          // Proceed with submission using previously saved answers if network flakes
        });
      }
      const result = await submitAttempt(attemptId);
      if (result.needsManualGrading || result.percentage === null || result.score === null) {
        toast.success('Assessment submitted! Your response is pending manual review.');
      } else {
        toast.success(
          `Assessment submitted! Score: ${result.score}/${result.totalPoints} (${result.percentage}%)`,
        );
      }
      router.push(`/student/assessments/${assessment.id}/result?attemptId=${result.attemptId}`);
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : String(err)) || 'Failed to submit');
      setSubmitting(false);
    }
  };

  // ── Auto-submit when time runs out ──
  useEffect(() => {
    if (secondsLeft === 0 && attemptId) {
      queueMicrotask(() => {
        void performSubmit();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, attemptId]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (!attemptId || !currentQuestion) {
    return (
      <div className="max-w-narrow mx-auto text-center py-16">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-muted-foreground">Loading assessment...</p>
      </div>
    );
  }

  const progress = ((currentIndex + 1) / questions.length) * 100;
  const isLast = currentIndex === questions.length - 1;
  const unansweredCount = questions.length - answeredCount;
  const flaggedCount = flagged.size;
  const isCurrentFlagged = flagged.has(currentQuestion.id);

  return (
    <div className="max-w-narrow mx-auto pb-4">
      {/* Sticky Exam Header & Timer */}
      <div
        data-testid="sticky-exam-timer"
        className="sticky top-16 z-20 -mx-4 sm:mx-0 sm:rounded-xl bg-white/95 dark:bg-card/95 border-b sm:border border-border px-4 py-3 mb-4 shadow-xs"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-semibold text-foreground text-sm sm:text-base truncate">
              {assessment.title}
            </h2>
            <p className="text-xs text-muted-foreground">
              {answeredCount} of {questions.length} answered
              {flaggedCount > 0 && (
                <span className="ml-2 text-amber-600 dark:text-amber-400">
                  • {flaggedCount} flagged
                </span>
              )}
            </p>
          </div>
          {secondsLeft !== null && (
            <div
              role="timer"
              aria-label="Time remaining"
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-mono font-semibold ${
                secondsLeft < 300
                  ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                  : secondsLeft < 600
                    ? 'bg-primary-light text-primary dark:bg-blue-950/60 dark:text-blue-300'
                    : 'bg-muted text-gray-800 dark:bg-card dark:text-gray-200'
              }`}
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              {formatTime(secondsLeft)}
            </div>
          )}
        </div>
        {/* Animated progress bar */}
        <div className="mt-2.5 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-primary rounded-full"
            initial={false}
            animate={{ width: `${progress}%` }}
            transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 28 }}
          />
        </div>
      </div>

      {/* Thumb-friendly Question Navigator (>= 44x44px touch targets) */}
      <div
        role="navigation"
        aria-label="Question navigator"
        className="flex gap-2 overflow-x-auto pb-2 mb-4"
      >
        {questions.map((q, i) => {
          const answered = isAnswerFilled(answers[q.id]);
          const isFlagged = flagged.has(q.id);
          return (
            <motion.button
              key={q.id}
              type="button"
              whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
              onClick={() => goToIndex(i)}
              aria-label={`Question ${i + 1}${answered ? ' (answered)' : ''}${isFlagged ? ' (flagged for review)' : ''}`}
              aria-current={i === currentIndex ? 'step' : undefined}
              className={`relative min-h-11 min-w-11 shrink-0 px-3 rounded-xl text-sm font-semibold transition ${
                i === currentIndex
                  ? 'bg-primary text-white shadow-xs'
                  : answered
                    ? 'bg-success-bg dark:bg-success-bg text-success dark:text-green-300 border border-success/40 dark:border-success/30'
                    : 'bg-muted dark:bg-card text-foreground hover:bg-muted dark:hover:bg-card-hover'
              } ${isFlagged ? 'ring-2 ring-amber-400 ring-offset-1' : ''}`}
            >
              {i + 1}
              {isFlagged && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-400 border border-white dark:border-card"
                />
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Animated Question Card */}
      <div className="overflow-hidden mb-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentQuestion.id}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: direction * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: direction * -24 }}
            transition={shouldReduceMotion ? { duration: 0.1 } : { duration: 0.22, ease: 'easeOut' }}
            className="bg-card rounded-xl border border-border p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Question {currentIndex + 1} of {questions.length}
                </span>
                <span className="text-xs text-muted-foreground">•</span>
                <span className="text-xs text-muted-foreground">
                  {currentQuestion.points} point{currentQuestion.points > 1 ? 's' : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleFlag(currentQuestion.id)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                  isCurrentFlagged
                    ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                {isCurrentFlagged ? 'Flagged' : 'Flag for review'}
              </button>
            </div>

            <h3 className="text-lg font-medium text-foreground mb-4">
              {currentQuestion.prompt}
            </h3>

            {currentQuestion.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentQuestion.imageUrl}
                alt={`Illustration for question ${currentIndex + 1}`}
                className="mb-5 max-h-72 w-auto rounded-lg border border-border object-contain"
              />
            )}

            {/* Render answer input based on type */}
            <div className="space-y-3">
              {(currentQuestion.type === 'MULTIPLE_CHOICE' || currentQuestion.type === 'TRUE_FALSE') && (
                currentOptions.length > 0 ? (
                  <div className="space-y-2.5">
                    {currentOptions.map((option, i) => {
                      const selected = answers[currentQuestion.id]?.selectedOptionId === option.id;
                      const letter = String.fromCharCode(65 + i);
                      return (
                        <motion.label
                          key={option.id}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
                          className={`flex min-h-12 items-center gap-3.5 p-3.5 rounded-xl border cursor-pointer transition ${
                            selected
                              ? 'border-primary bg-primary-light'
                              : 'border-border hover:bg-muted dark:hover:bg-card-hover/50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`answer-${currentQuestion.id}`}
                            checked={selected}
                            onChange={() => handleAnswer('selectedOptionId', option.id)}
                            className="h-5 w-5 shrink-0 text-primary"
                          />
                          <span className="text-sm sm:text-base text-foreground">
                            <span className="font-semibold mr-1.5">{letter}.</span>
                            {option.text}
                          </span>
                        </motion.label>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    No options are configured for this question yet.
                  </p>
                )
              )}

              {(currentQuestion.type === 'FILL_IN_BLANK' ||
                currentQuestion.type === 'SHORT_ANSWER' ||
                currentQuestion.type === 'ESSAY') && (
                <Textarea
                  className="w-full scroll-mb-32 sm:text-sm"
                  value={String(answers[currentQuestion.id]?.textAnswer ?? '')}
                  onChange={(e) => handleAnswer('textAnswer', e.target.value)}
                  rows={currentQuestion.type === 'ESSAY' ? 6 : 3}
                  placeholder="Type your answer..."
                />
              )}

              {currentQuestion.type === 'FILE_UPLOAD' && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                  File uploads are temporarily disabled until private file upload support is enabled.
                </div>
              )}

              {currentQuestion.type === 'MATCHING' && (
                Array.isArray(currentQuestion.matchingLeft) &&
                currentQuestion.matchingLeft.length > 0 &&
                Array.isArray(currentQuestion.matchingRight) &&
                currentQuestion.matchingRight.length > 0 ? (
                  <div className="space-y-3" role="group" aria-label="Matching pairs">
                    {currentQuestion.matchingLeft.map((leftItem, idx) => {
                      const existingPairs = Array.isArray(answers[currentQuestion.id]?.matchingAnswer)
                        ? (answers[currentQuestion.id]?.matchingAnswer as Array<{ left: string; right: string }>)
                        : [];
                      const selectedRight =
                        existingPairs.find((p) => p.left === leftItem)?.right ?? '';

                      return (
                        <div
                          key={`${leftItem}-${idx}`}
                          className="flex flex-col gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                        >
                          <label
                            htmlFor={`match-${currentQuestion.id}-${idx}`}
                            className="text-sm font-medium text-foreground sm:flex-1"
                          >
                            {leftItem}
                          </label>
                          <select
                            id={`match-${currentQuestion.id}-${idx}`}
                            className="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary sm:w-64"
                            value={selectedRight}
                            onChange={(e) => {
                              const nextRight = e.target.value;
                              const withoutCurrent = existingPairs.filter((p) => p.left !== leftItem);
                              const nextPairs = nextRight
                                ? [...withoutCurrent, { left: leftItem, right: nextRight }]
                                : withoutCurrent;
                              handleAnswer('matchingAnswer', nextPairs);
                            }}
                          >
                            <option value="">Select a match…</option>
                            {currentQuestion.matchingRight!.map((rightOpt, rIdx) => (
                              <option key={`${rightOpt}-${rIdx}`} value={rightOpt}>
                                {rightOpt}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    No matching pairs are configured for this question yet.
                  </p>
                )
              )}

              {currentQuestion.type === 'NUMERIC' && (
                <Input
                  className="min-h-12 w-full scroll-mb-32 text-base sm:text-sm"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  value={
                    answers[currentQuestion.id]?.numericAnswer != null
                      ? String(answers[currentQuestion.id]?.numericAnswer)
                      : ''
                  }
                  onChange={(e) =>
                    handleAnswer(
                      'numericAnswer',
                      e.target.value === '' ? undefined : parseFloat(e.target.value),
                    )
                  }
                  placeholder="Enter a number..."
                />
              )}

              {saving === currentQuestion.id && (
                <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <span className="inline-block w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                  <span>Saving...</span>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Sticky One-Handed Navigation Bar */}
      <div className="sticky bottom-0 z-20 -mx-4 flex items-center justify-between gap-3 border-t border-border bg-white/95 px-4 py-3 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 dark:border-border dark:bg-card/95">
        <Button
          variant="ghost"
          className="gap-1.5"
          type="button"
          onClick={() => goToIndex(currentIndex - 1)}
          disabled={currentIndex === 0}
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          Previous
        </Button>

        {isLast ? (
          <button
            type="button"
            onClick={() => setShowSubmitConfirm(true)}
            disabled={submitting}
            className="inline-flex min-h-12 items-center justify-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-semibold transition disabled:opacity-50"
          >
            <CheckCircle className="w-4 h-4" aria-hidden="true" />
            {submitting ? 'Submitting...' : 'Submit'}
          </button>
        ) : (
          <Button
            variant="default"
            className="min-h-12 gap-1.5"
            type="button"
            onClick={() => goToIndex(currentIndex + 1)}
          >
            Next
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        )}
      </div>
      <p className="mt-3 hidden text-center text-xs text-muted-foreground sm:block">
        Shortcuts: ← / → navigate · 1–6 choose option · F flag for review
      </p>
      <ConfirmModal
        open={showSubmitConfirm}
        onOpenChange={setShowSubmitConfirm}
        title="Submit assessment?"
        description={
          unansweredCount > 0 || flaggedCount > 0
            ? `You have ${unansweredCount > 0 ? `${unansweredCount} unanswered` : ''}${unansweredCount > 0 && flaggedCount > 0 ? ' and ' : ''}${flaggedCount > 0 ? `${flaggedCount} flagged for review` : ''} question${unansweredCount + flaggedCount === 1 ? '' : 's'}. Are you sure you want to submit? Your answers cannot be changed after submitting.`
            : 'Are you sure you want to submit? Your answers cannot be changed after submitting.'
        }
        confirmLabel="Submit"
        variant="default"
        onConfirm={performSubmit}
        confirmButtonDisabled={submitting}
      />
    </div>
  );
}
