'use client';

// Client-side assessment runner with timer, auto-save, and question navigation
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { startAttempt, saveAnswer, submitAttempt } from '@/lib/actions/attempts';
import { toast } from 'sonner';
import { Clock, ChevronLeft, ChevronRight, CheckCircle } from 'lucide-react';

interface Question {
  id: string;
  type: string;
  prompt: string;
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
  timeLimit: number | null;
}

export default function AssessmentRunner({
  assessment,
  attemptId: initialAttemptId,
  timeLimit,
}: AssessmentRunnerProps) {
  const router = useRouter();
  const [attemptId, setAttemptId] = useState<string | null>(initialAttemptId);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [secondsLeft, setSecondsLeft] = useState(timeLimit ? timeLimit * 60 : null);
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const questions = assessment.questions.sort((a, b) => a.order - b.order);
  const currentQuestion = questions[currentIndex];

  // ── Start attempt if needed ──
  useEffect(() => {
    if (!attemptId) {
      startAttempt(assessment.id)
        .then((res) => setAttemptId(res.attemptId))
        .catch(() => toast.error('Could not start assessment'));
    }
  }, [attemptId, assessment.id]);

  // ── Timer countdown ──
  useEffect(() => {
    if (secondsLeft === null || secondsLeft <= 0) return;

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
  }, [secondsLeft]);

  // ── Auto-submit when time runs out ──
  useEffect(() => {
    if (secondsLeft === 0 && attemptId) {
      handleSubmit();
    }
  }, [secondsLeft]);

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

  // ── Auto-save with debounce ──
  const debouncedSave = useCallback(
    (questionId: string, answer: any) => {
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
      }, 1000);
    },
    [attemptId]
  );

  // ── Handle answer change ──
  const handleAnswer = (field: string, value: any) => {
    if (!currentQuestion) return;
    const newAnswer = { ...answers[currentQuestion.id], [field]: value };
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: newAnswer }));
    debouncedSave(currentQuestion.id, newAnswer);
  };

  // ── Submit ──
  const handleSubmit = async () => {
    if (!attemptId || submitting) return;
    if (!confirm('Are you sure you want to submit?')) return;

    setSubmitting(true);
    try {
      const result = await submitAttempt(attemptId);
      toast.success(
        `Assessment submitted! Score: ${result.score}/${result.totalPoints} (${result.percentage.toFixed(1)}%)`
      );
      router.push(`/assessments/${assessment.id}/result?attemptId=${result.attemptId}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit');
      setSubmitting(false);
    }
  };

  // ── Format time ──
  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (!attemptId || !currentQuestion) {
    return (
      <div className="max-w-3xl mx-auto text-center py-16">
        <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-gray-500">Loading assessment...</p>
      </div>
    );
  }

  const progress = ((currentIndex + 1) / questions.length) * 100;
  const isLast = currentIndex === questions.length - 1;

  return (
    <div className="max-w-3xl mx-auto pb-4">
      {/* Sticky Exam Header & Timer */}
      <div
        data-testid="sticky-exam-timer"
        className="sticky top-16 z-20 -mx-4 sm:mx-0 sm:rounded-xl bg-white/95 dark:bg-gray-900/95 border-b sm:border border-gray-200 dark:border-gray-700 px-4 py-3 mb-4 shadow-xs"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-gray-900 dark:text-gray-100 text-sm sm:text-base truncate">
            {assessment.title}
          </h2>
          {secondsLeft !== null && (
            <div
              role="timer"
              aria-label="Time remaining"
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-mono font-semibold ${
                secondsLeft < 300
                  ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                  : secondsLeft < 600
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatTime(secondsLeft)}
            </div>
          )}
        </div>
        {/* Progress bar */}
        <div className="mt-2.5 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 rounded-full transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Thumb-friendly Question Navigator (>= 44x44px touch targets) */}
      <div
        role="navigation"
        aria-label="Question navigator"
        className="flex gap-2 overflow-x-auto pb-2 mb-4"
      >
        {questions.map((q, i) => (
          <button
            key={q.id}
            type="button"
            onClick={() => setCurrentIndex(i)}
            aria-label={`Question ${i + 1}`}
            aria-current={i === currentIndex ? 'step' : undefined}
            className={`min-h-[44px] min-w-[44px] shrink-0 px-3 rounded-xl text-sm font-semibold transition ${
              i === currentIndex
                ? 'bg-blue-600 text-white shadow-xs'
                : answers[q.id]
                  ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 border border-green-300 dark:border-green-800'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
            }`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      {/* Question card */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
            Question {currentIndex + 1} of {questions.length}
          </span>
          <span className="text-xs text-gray-400">•</span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {currentQuestion.points} point{currentQuestion.points > 1 ? 's' : ''}
          </span>
        </div>

        <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-6">
          {currentQuestion.prompt}
        </h3>

        {/* Render answer input based on type */}
        <div className="space-y-3">
          {(currentQuestion.type === 'MULTIPLE_CHOICE' || currentQuestion.type === 'TRUE_FALSE') && (
            <div className="space-y-2.5">
              {['A', 'B', 'C', 'D', 'E', 'F'].map((label, i) => (
                <label
                  key={i}
                  className={`flex min-h-[48px] items-center gap-3.5 p-3.5 rounded-xl border cursor-pointer transition ${
                    answers[currentQuestion.id]?.selectedOptionId === `opt-${i}`
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50'
                  }`}
                >
                  <input
                    type="radio"
                    name={`answer-${currentQuestion.id}`}
                    checked={answers[currentQuestion.id]?.selectedOptionId === `opt-${i}`}
                    onChange={() => handleAnswer('selectedOptionId', `opt-${i}`)}
                    className="h-5 w-5 shrink-0 text-blue-600"
                  />
                  <span className="text-sm sm:text-base text-gray-800 dark:text-gray-200">
                    {label}. (Option {label})
                  </span>
                </label>
              ))}
            </div>
          )}

          {(currentQuestion.type === 'FILL_IN_BLANK' ||
            currentQuestion.type === 'SHORT_ANSWER' ||
            currentQuestion.type === 'ESSAY') && (
            <textarea
              value={answers[currentQuestion.id]?.textAnswer || ''}
              onChange={(e) => handleAnswer('textAnswer', e.target.value)}
              rows={currentQuestion.type === 'ESSAY' ? 6 : 3}
              placeholder="Type your answer..."
              className="w-full scroll-mb-32 px-3.5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-base sm:text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          )}

          {currentQuestion.type === 'NUMERIC' && (
            <input
              type="number"
              inputMode="decimal"
              step="any"
              value={answers[currentQuestion.id]?.numericAnswer ?? ''}
              onChange={(e) => handleAnswer('numericAnswer', parseFloat(e.target.value))}
              placeholder="Enter a number..."
              className="min-h-[48px] w-full scroll-mb-32 px-3.5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 text-base sm:text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          )}

          {saving === currentQuestion.id && (
            <p className="text-xs text-gray-400 flex items-center gap-1">
              <div className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
              Saving...
            </p>
          )}
        </div>
      </div>

      {/* Sticky One-Handed Navigation Bar (remains visible above mobile keyboard) */}
      <div className="sticky bottom-0 z-20 -mx-4 flex items-center justify-between gap-3 border-t border-gray-200 bg-white/95 px-4 py-3 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 dark:border-gray-700 dark:bg-gray-900/95">
        <button
          type="button"
          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
          disabled={currentIndex === 0}
          className="inline-flex min-h-[48px] items-center justify-center gap-1.5 px-5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 transition disabled:opacity-50"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </button>

        {isLast ? (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-semibold transition disabled:opacity-50"
          >
            <CheckCircle className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Submit'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
            className="inline-flex min-h-[48px] items-center justify-center gap-1.5 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
