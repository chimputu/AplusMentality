export type PastPaperCategoryKey =
  | 'final_exam'
  | 'test'
  | 'quiz'
  | 'assignment'
  | 'tutorial_sheet';

export type PastPaperViewCategory = PastPaperCategoryKey | 'all';

export interface PastPaperCategoryMeta {
  value: PastPaperCategoryKey;
  label: string;
  pluralLabel: string;
  description: string;
  badgeClass: string;
  iconBgClass: string;
  iconTextClass: string;
  accentBorderHover: string;
}

export const PAST_PAPER_CATEGORIES: PastPaperCategoryMeta[] = [
  {
    value: 'final_exam',
    label: 'Final Exam',
    pluralLabel: 'Final Exams',
    description: 'End-of-semester and final examination papers for exam prep.',
    badgeClass:
      'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
    iconBgClass: 'bg-orange-50 dark:bg-orange-900/25',
    iconTextClass: 'text-orange-600 dark:text-orange-400',
    accentBorderHover: 'hover:border-orange-300 dark:hover:border-orange-700',
  },
  {
    value: 'test',
    label: 'Test',
    pluralLabel: 'Tests',
    description: 'Mid-semester tests, class tests, and revision papers.',
    badgeClass: 'bg-info-bg text-primary dark:bg-info-bg dark:text-primary',
    iconBgClass: 'bg-blue-50 dark:bg-blue-900/25',
    iconTextClass: 'text-blue-600 dark:text-blue-400',
    accentBorderHover: 'hover:border-blue-300 dark:hover:border-blue-700',
  },
  {
    value: 'quiz',
    label: 'Quiz',
    pluralLabel: 'Quizzes',
    description: 'Short quizzes and quick knowledge checks from past terms.',
    badgeClass:
      'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
    iconBgClass: 'bg-purple-50 dark:bg-purple-900/25',
    iconTextClass: 'text-purple-600 dark:text-purple-400',
    accentBorderHover: 'hover:border-purple-300 dark:hover:border-purple-700',
  },
  {
    value: 'assignment',
    label: 'Assignment',
    pluralLabel: 'Assignments',
    description: 'Coursework briefs, take-home tasks, and past assignments.',
    badgeClass:
      'bg-success-bg text-success dark:bg-success-bg dark:text-success',
    iconBgClass: 'bg-emerald-50 dark:bg-emerald-900/25',
    iconTextClass: 'text-emerald-600 dark:text-emerald-400',
    accentBorderHover: 'hover:border-emerald-300 dark:hover:border-emerald-700',
  },
  {
    value: 'tutorial_sheet',
    label: 'Tutorial Sheet',
    pluralLabel: 'Tutorial Sheets',
    description: 'Guided problem sets, practice sheets, and lab tutorials.',
    badgeClass:
      'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300',
    iconBgClass: 'bg-cyan-50 dark:bg-cyan-900/25',
    iconTextClass: 'text-cyan-600 dark:text-cyan-400',
    accentBorderHover: 'hover:border-cyan-300 dark:hover:border-cyan-700',
  },
];

export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  PAST_PAPER_CATEGORIES.map((c) => [c.value, c.label])
);

export const CATEGORY_PLURAL_LABELS: Record<string, string> = {
  all: 'All Past Papers',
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
