/**
 * Client-safe progress types + category mapping. Kept free of Prisma/server
 * imports so client components can use them without pulling `pg` into the
 * browser bundle. Server logic lives in lib/progress.ts.
 */

export const RESOURCE_TYPES = ['VIDEO', 'SLIDE', 'QUIZ', 'TEST', 'ASSIGNMENT', 'PAST_PAPER', 'ASSESSMENT'] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

/** Display categories. TEST and native ASSESSMENT fold into QUIZ. */
export type ProgressCategory = 'VIDEO' | 'SLIDE' | 'QUIZ' | 'ASSIGNMENT' | 'PAST_PAPER';
export const PROGRESS_CATEGORIES: ProgressCategory[] = ['VIDEO', 'SLIDE', 'QUIZ', 'ASSIGNMENT', 'PAST_PAPER'];

export function categoryOf(type: string): ProgressCategory {
  switch (type) {
    case 'VIDEO':
      return 'VIDEO';
    case 'SLIDE':
      return 'SLIDE';
    case 'ASSIGNMENT':
      return 'ASSIGNMENT';
    case 'PAST_PAPER':
      return 'PAST_PAPER';
    default:
      return 'QUIZ'; // QUIZ | TEST | ASSESSMENT
  }
}

export interface CategoryProgress {
  completed: number;
  total: number;
}

export interface CourseProgressSummary {
  percentage: number;
  completedItems: number;
  totalItems: number;
  byCategory: Record<ProgressCategory, CategoryProgress>;
}
