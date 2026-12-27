import { gradeAnswer, type AnswerInput, type QuestionOption } from './grader';

export interface ScorableQuestion {
  id: string;
  order: number;
  type: string;
  prompt: string;
  points: number;
  options?: unknown;
  correctId?: string | null;
  correctText?: string | null;
  acceptedAnswers?: unknown;
  correctNumber?: number | null;
  tolerance?: number | null;
  matchingPairs?: unknown;
  explanation?: string | null;
}

export interface NormalizedAnswerRow {
  questionId: string;
  selectedOptionId: string | null;
  textAnswer: string | null;
  numericAnswer: number | null;
  pointsEarned: number | null;
  feedback: string | null;
}

function parseOptions(raw: unknown): QuestionOption[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: QuestionOption[] = [];
  for (const item of raw) {
    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      if (typeof obj.id === 'string') {
        out.push({
          id: obj.id,
          text: typeof obj.text === 'string' ? obj.text : typeof obj.label === 'string' ? obj.label : obj.id,
          isCorrect: Boolean(obj.isCorrect),
        });
      }
    }
  }
  return out.length > 0 ? out : undefined;
}

function parseMatchingPairs(raw: unknown): Array<{ left: string; right: string }> | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: Array<{ left: string; right: string }> = [];
  for (const item of raw) {
    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      if (typeof obj.left === 'string' && typeof obj.right === 'string') {
        out.push({ left: obj.left, right: obj.right });
      }
    }
  }
  return out.length > 0 ? out : undefined;
}

export function isManualQuestionType(type: string): boolean {
  return type === 'ESSAY' || type === 'FILE_UPLOAD';
}

/**
 * Merges `attempt.normalizedAnswers` rows with `attempt.answers` JSON and
 * computes objective question points via `gradeAnswer()` when a normalized
 * row is not yet stored. Used by grading pages and `PUT /submissions`.
 */
export function buildMergedGradingAnswers(
  questions: ScorableQuestion[],
  normalizedAnswers: NormalizedAnswerRow[],
  rawJsonAnswers: unknown,
): NormalizedAnswerRow[] {
  const jsonMap =
    rawJsonAnswers && typeof rawJsonAnswers === 'object' && !Array.isArray(rawJsonAnswers)
      ? (rawJsonAnswers as Record<string, Partial<AnswerInput>>)
      : {};
  const normByQ = new Map(normalizedAnswers.map((a) => [a.questionId, a]));

  return questions.map((q) => {
    const norm = normByQ.get(q.id);
    const jsonAns = jsonMap[q.id] ?? {};

    const selectedOptionId = norm?.selectedOptionId ?? (typeof jsonAns.selectedOptionId === 'string' ? jsonAns.selectedOptionId : null);
    const textAnswer = norm?.textAnswer ?? (typeof jsonAns.textAnswer === 'string' ? jsonAns.textAnswer : null);
    const numericAnswer =
      norm?.numericAnswer ??
      (typeof jsonAns.numericAnswer === 'number' && Number.isFinite(jsonAns.numericAnswer)
        ? jsonAns.numericAnswer
        : null);

    let pointsEarned = norm?.pointsEarned ?? null;
    if (pointsEarned === null && !isManualQuestionType(q.type)) {
      const graded = gradeAnswer(
        {
          type: q.type === 'IMAGE_CHOICE' ? 'MULTIPLE_CHOICE' : q.type,
          points: q.points,
          correctOptionId: q.correctId ?? undefined,
          acceptedAnswers: (() => {
            const arr = Array.isArray(q.acceptedAnswers)
              ? q.acceptedAnswers.filter((v): v is string => typeof v === 'string')
              : [];
            if (arr.length > 0) return arr;
            return q.correctText ? [q.correctText] : undefined;
          })(),
          correctNumber: q.correctNumber ?? undefined,
          tolerance: q.tolerance ?? undefined,
          options: parseOptions(q.options),
          matchingPairs: parseMatchingPairs(q.matchingPairs),
        },
        {
          selectedOptionId: selectedOptionId ?? undefined,
          textAnswer: textAnswer ?? undefined,
          numericAnswer: numericAnswer ?? undefined,
          matchingAnswer: parseMatchingPairs(jsonAns.matchingAnswer),
        },
      );
      pointsEarned = graded ? graded.pointsEarned : 0;
    }

    return {
      questionId: q.id,
      selectedOptionId,
      textAnswer,
      numericAnswer,
      pointsEarned,
      feedback: norm?.feedback ?? null,
    };
  });
}
