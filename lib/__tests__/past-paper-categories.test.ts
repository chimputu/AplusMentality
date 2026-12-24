import { describe, expect, it } from 'vitest';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  PAST_PAPER_CATEGORIES,
  getCategoryMeta,
  isValidViewCategory,
} from '@/lib/past-papers/categories';

describe('past paper categories', () => {
  it('defines the exact 7 standardized categories with uniform neutral badges', () => {
    expect(PAST_PAPER_CATEGORIES.map((c) => c.label)).toEqual([
      'Exam Past Papers',
      'Tests',
      'Quizzes',
      'Assignments',
      'Labs',
      'Tutorial Sheets',
      'Revision Questions',
    ]);
    for (const cat of PAST_PAPER_CATEGORIES) {
      expect(CATEGORY_COLORS[cat.value]).toBe('bg-slate-100 text-slate-700');
      expect(CATEGORY_LABELS[cat.value]).toBe(cat.label);
    }
  });

  it('validates view categories correctly', () => {
    expect(isValidViewCategory('all')).toBe(true);
    expect(isValidViewCategory('final_exam')).toBe(true);
    expect(isValidViewCategory('lab')).toBe(true);
    expect(isValidViewCategory('tutorial_sheet')).toBe(true);
    expect(isValidViewCategory('revision_question')).toBe(true);
    expect(isValidViewCategory('unknown')).toBe(false);
    expect(isValidViewCategory(null)).toBe(false);
  });

  it('returns metadata for known categories', () => {
    expect(getCategoryMeta('lab')?.pluralLabel).toBe('Labs');
    expect(getCategoryMeta('revision_question')?.pluralLabel).toBe('Revision Questions');
    expect(getCategoryMeta('nonexistent')).toBeUndefined();
  });
});
