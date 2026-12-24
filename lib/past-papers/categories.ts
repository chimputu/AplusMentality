export type PastPaperCategoryKey =
  | 'final_exam'
  | 'test'
  | 'quiz'
  | 'assignment'
  | 'lab'
  | 'tutorial_sheet'
  | 'revision_question';

export type PastPaperViewCategory = PastPaperCategoryKey | 'all';

export interface PastPaperCategoryMeta {
  value: PastPaperCategoryKey;
  label: string;
  pluralLabel: string;
  description: string;
  badgeClass: string;
}

const NEUTRAL_BADGE = 'bg-slate-100 text-slate-700';

export const PAST_PAPER_CATEGORIES: PastPaperCategoryMeta[] = [
  {
    value: 'final_exam',
    label: 'Exam Past Papers',
    pluralLabel: 'Exam Past Papers',
    description: 'End-of-semester and final examination papers.',
    badgeClass: NEUTRAL_BADGE,
  },
  {
    value: 'test',
    label: 'Tests',
    pluralLabel: 'Tests',
    description: 'Mid-semester tests and class test papers.',
    badgeClass: NEUTRAL_BADGE,
  },
  {
    value: 'quiz',
    label: 'Quizzes',
    pluralLabel: 'Quizzes',
    description: 'Short quizzes and quick knowledge checks.',
    badgeClass: NEUTRAL_BADGE,
  },
  {
    value: 'assignment',
    label: 'Assignments',
    pluralLabel: 'Assignments',
    description: 'Coursework briefs and past assignments.',
    badgeClass: NEUTRAL_BADGE,
  },
  {
    value: 'lab',
    label: 'Labs',
    pluralLabel: 'Labs',
    description: 'Practical lab sheets, manuals, and exercises.',
    badgeClass: NEUTRAL_BADGE,
  },
  {
    value: 'tutorial_sheet',
    label: 'Tutorial Sheets',
    pluralLabel: 'Tutorial Sheets',
    description: 'Guided problem sets and tutorial sheets.',
    badgeClass: NEUTRAL_BADGE,
  },
  {
    value: 'revision_question',
    label: 'Revision Questions',
    pluralLabel: 'Revision Questions',
    description: 'Practice banks and revision question sets.',
    badgeClass: NEUTRAL_BADGE,
  },
];

export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  PAST_PAPER_CATEGORIES.map((c) => [c.value, c.label])
);

export const CATEGORY_PLURAL_LABELS: Record<string, string> = {
  all: 'All',
  ...Object.fromEntries(PAST_PAPER_CATEGORIES.map((c) => [c.value, c.pluralLabel])),
};

export const CATEGORY_COLORS: Record<string, string> = Object.fromEntries(
  PAST_PAPER_CATEGORIES.map((c) => [c.value, c.badgeClass])
);

export const VALID_PAST_PAPER_CATEGORY_SET = new Set<string>(
  PAST_PAPER_CATEGORIES.map((c) => c.value)
);

export function getCategoryMeta(category: string): PastPaperCategoryMeta | undefined {
  return PAST_PAPER_CATEGORIES.find((c) => c.value === category);
}

export function isValidViewCategory(
  value: string | null | undefined
): value is PastPaperViewCategory {
  if (!value) return false;
  return value === 'all' || VALID_PAST_PAPER_CATEGORY_SET.has(value);
}
