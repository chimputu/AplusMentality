// lib/grade-assessment.ts
// Unified adapter delegating to lib/assessment/grader.ts so both submission paths
// share a single authoritative grading engine.
import { gradeAnswer, GRADER_VERSION, type QuestionOption } from '@/lib/assessment/grader';
import { gradeForPercent, isPass, toPercent } from '@/lib/grading/mu-scale';

interface Question {
  id: string;
  type: string;
  correctId?: string | null;
  correctText?: string | null;
  acceptedAnswers?: unknown;
  correctNumber?: number | null;
  tolerance?: number | null;
  options?: unknown;
  questionOptions?: Array<{ id: string; text: string; isCorrect: boolean }>;
  matchingPairs?: unknown;
  explanation?: string | null;
  points: number;
}

interface Answer {
  questionId: string;
  selectedId?: string | null;
  selectedOptionId?: string | null;
  text?: string | null;
  textAnswer?: string | null;
  numericAnswer?: number | null;
  matchingAnswer?: Array<{ left: string; right: string }> | null;
  fileUrl?: string | null;
}

interface GradeInput {
  questions: Question[];
  answers: Answer[];
  passingScore: number;
  passMarkOverride?: boolean;
}

interface GradeBreakdown {
  questionId: string;
  points: number;
  earned: number;
  isCorrect: boolean | null;
  feedback?: string;
  needsManualGrading: boolean;
}

interface GradeResult {
  score: number;
  totalPoints: number;
  percentage: number;
  passed: boolean;
  gradeLetter: string;
  gradePoints: number;
  graderVersion: string;
  needsManualGrading: boolean;
  breakdown: GradeBreakdown[];
}

function toAcceptedAnswers(question: Question): string[] | undefined {
  if (Array.isArray(question.acceptedAnswers)) {
    const list = question.acceptedAnswers.filter((a): a is string => typeof a === 'string');
    if (list.length > 0) return list;
  }
  if (typeof question.correctText === 'string' && question.correctText.trim()) {
    return [question.correctText];
  }
  return undefined;
}

function toQuestionOptions(question: Question): QuestionOption[] | undefined {
  if (Array.isArray(question.questionOptions) && question.questionOptions.length > 0) {
    return question.questionOptions.map((o) => ({
      id: o.id,
      text: o.text,
      isCorrect: Boolean(o.isCorrect),
    }));
  }
  const raw = question.options;
  if (!Array.isArray(raw)) return undefined;
  const parsed: QuestionOption[] = [];
  for (const item of raw) {
    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      if (typeof obj.id === 'string') {
        parsed.push({
          id: obj.id,
          text: typeof obj.text === 'string' ? obj.text : '',
          isCorrect: Boolean(obj.isCorrect),
        });
      }
    }
  }
  return parsed.length > 0 ? parsed : undefined;
}

export function gradeAssessment({
  questions,
  answers,
  passingScore,
  passMarkOverride = false,
}: GradeInput): GradeResult {
  let score = 0;
  let totalPoints = 0;
  let needsManualGrading = false;
  const breakdown: GradeBreakdown[] = [];

  for (const question of questions) {
    const answer = answers.find((a) => a.questionId === question.id);
    totalPoints += question.points;

    // Normalize IMAGE_CHOICE to MULTIPLE_CHOICE for the shared grader
    const graderType = question.type === 'IMAGE_CHOICE' ? 'MULTIPLE_CHOICE' : question.type;
    const result = gradeAnswer(
      {
        type: graderType,
        points: question.points,
        explanation: question.explanation ?? undefined,
        correctOptionId: question.correctId ?? undefined,
        acceptedAnswers: toAcceptedAnswers(question),
        correctNumber: question.correctNumber ?? undefined,
        tolerance: question.tolerance ?? undefined,
        options: toQuestionOptions(question),
        matchingPairs: Array.isArray(question.matchingPairs)
          ? (question.matchingPairs as Array<{ left: string; right: string }>)
          : undefined,
      },
      {
        selectedOptionId: answer?.selectedOptionId ?? answer?.selectedId ?? undefined,
        textAnswer: answer?.textAnswer ?? answer?.text ?? undefined,
        numericAnswer: answer?.numericAnswer ?? undefined,
        matchingAnswer: answer?.matchingAnswer ?? undefined,
      },
    );

    if (result === null) {
      needsManualGrading = true;
      breakdown.push({
        questionId: question.id,
        points: question.points,
        earned: 0,
        isCorrect: null,
        needsManualGrading: true,
      });
    } else {
      score += result.pointsEarned;
      breakdown.push({
        questionId: question.id,
        points: question.points,
        earned: result.pointsEarned,
        isCorrect: result.isCorrect,
        feedback: result.feedback,
        needsManualGrading: false,
      });
    }
  }

  const percentage = toPercent(score, totalPoints);
  const band = gradeForPercent(percentage);
  const passed = passMarkOverride ? percentage >= passingScore : isPass(percentage);

  return {
    score,
    totalPoints,
    percentage,
    passed,
    gradeLetter: band.grade,
    gradePoints: band.points,
    graderVersion: GRADER_VERSION,
    needsManualGrading,
    breakdown,
  };
}
