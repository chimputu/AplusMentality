import type { ResultReveal } from '@/generated/prisma/enums';

export interface RevealPolicyAssessment {
  showAnswersAfter: ResultReveal | string;
  closeAt?: Date | null;
  resultsReleasedAt?: Date | null;
}

export interface RevealPolicyAttempt {
  submittedAt?: Date | string | null;
}

/**
 * Determine whether answer keys and explanations may be revealed to a student
 * based on the assessment's `showAnswersAfter` policy.
 *
 * SECURITY: Always requires a submitted attempt (`attempt.submittedAt` non-null)
 * so answer keys can never be revealed for an in-progress attempt.
 */
export function canRevealAnswers(
  assessment: RevealPolicyAssessment,
  attempt: RevealPolicyAttempt | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!attempt?.submittedAt) {
    return false;
  }

  switch (assessment.showAnswersAfter) {
    case 'IMMEDIATELY':
      return true;
    case 'AFTER_CLOSE':
      return Boolean(assessment.closeAt && now >= assessment.closeAt);
    case 'AFTER_MANUAL':
      return Boolean(assessment.resultsReleasedAt && now >= assessment.resultsReleasedAt);
    case 'NEVER':
    default:
      return false;
  }
}

/**
 * Strip `isCorrect` / `correct` answer markers from JSON option arrays.
 */
export function sanitizeOptionsJson(options: unknown): unknown {
  if (!Array.isArray(options)) return options;
  return options.map((opt) => {
    if (opt && typeof opt === 'object' && !Array.isArray(opt)) {
      const rest = { ...(opt as Record<string, unknown>) };
      delete rest.isCorrect;
      delete rest.correct;
      return rest;
    }
    return opt;
  });
}

/**
 * Strip all answer-key fields from a question object before sending it to a
 * student during an active attempt or before results are allowed to be revealed.
 */
export function stripQuestionAnswerKey<T extends Record<string, unknown>>(question: T): Omit<
  T,
  | 'correctId'
  | 'correctText'
  | 'acceptedAnswers'
  | 'correctNumber'
  | 'tolerance'
  | 'matchingPairs'
  | 'explanation'
> {
  const safe: Record<string, unknown> = { ...question };
  delete safe.correctId;
  delete safe.correctText;
  delete safe.acceptedAnswers;
  delete safe.correctNumber;
  delete safe.tolerance;
  delete safe.matchingPairs;
  delete safe.explanation;

  if ('options' in safe) {
    safe.options = sanitizeOptionsJson(safe.options);
  }

  if (Array.isArray(safe.questionOptions)) {
    safe.questionOptions = safe.questionOptions.map((opt) => {
      if (opt && typeof opt === 'object' && !Array.isArray(opt)) {
        const rest = { ...(opt as Record<string, unknown>) };
        delete rest.isCorrect;
        return rest;
      }
      return opt;
    });
  }

  return safe as Omit<
    T,
    | 'correctId'
    | 'correctText'
    | 'acceptedAnswers'
    | 'correctNumber'
    | 'tolerance'
    | 'matchingPairs'
    | 'explanation'
  >;
}
