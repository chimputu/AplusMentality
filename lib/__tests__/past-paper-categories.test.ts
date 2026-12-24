import { describe, expect, it } from 'vitest';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  PAST_PAPER_CATEGORIES,
  getCategoryMeta,
  isValidViewCategory,
} from '@/lib/past-papers/categories';

describe('past paper categories', () => {
  it('includes tutorial_sheet alongside the core assessment categories', () => {
    const values = PAST_PAPER_CATEGORIES.map((c) => c.value);
    expect(values).toEqual([
      'final_exam',
      'test',
      'quiz',
      'assignment',
      'tutorial_sheet',
    ]);
    expect(CATEGORY_LABELS.tutorial_sheet).toBe('Tutorial Sheet');
    expect(CATEGORY_COLORS.tutorial_sheet).toBeTruthy();
  });

  it('validates view categories correctly', () => {
    expect(isValidViewCategory('all')).toBe(true);
    expect(isValidViewCategory('final_exam')).toBe(true);
    expect(isValidViewCategory('tutorial_sheet')).toBe(true);
    expect(isValidViewCategory('unknown')).toBe(false);
    expect(isValidViewCategory(null)).toBe(false);
  });

  it('returns metadata for known categories', () => {
    expect(getCategoryMeta('tutorial_sheet')?.pluralLabel).toBe('Tutorial Sheets');
    expect(getCategoryMeta('nonexistent')).toBeUndefined();
  });
});
