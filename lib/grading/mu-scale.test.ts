import { describe, expect, it } from 'vitest';
import {
  MU_PASS_MARK,
  MU_GRADE_BANDS,
  toPercent,
  gradeForPercent,
  isPass,
  gapToPass,
} from './mu-scale';

describe('MU grading scale', () => {
  it('defines pass mark as 50 and 8 official bands', () => {
    expect(MU_PASS_MARK).toBe(50);
    expect(MU_GRADE_BANDS).toHaveLength(8);
  });

  describe('toPercent', () => {
    it('returns 0 when total points is 0 or negative', () => {
      expect(toPercent(0, 0)).toBe(0);
      expect(toPercent(5, 0)).toBe(0);
      expect(toPercent(5, -10)).toBe(0);
    });

    it('rounds half up to whole-number percentages', () => {
      expect(toPercent(1, 2)).toBe(50);
      expect(toPercent(99, 200)).toBe(50); // 49.5 -> 50
      expect(toPercent(171, 200)).toBe(86); // 85.5 -> 86
      expect(toPercent(89, 200)).toBe(45); // 44.5 -> 45
      expect(toPercent(1, 3)).toBe(33); // 33.33 -> 33
      expect(toPercent(2, 3)).toBe(67); // 66.66 -> 67
    });

    it('returns 100 for perfect score and 0 for zero score', () => {
      expect(toPercent(20, 20)).toBe(100);
      expect(toPercent(0, 20)).toBe(0);
    });
  });

  describe('gradeForPercent boundary cases', () => {
    it.each([
      [0, 'D', 0, false],
      [44, 'D', 0, false],
      [45, 'D+', 0, false],
      [49, 'D+', 0, false],
      [50, 'C', 0.25, true],
      [54, 'C', 0.25, true],
      [55, 'C+', 0.5, true],
      [59, 'C+', 0.5, true],
      [60, 'B', 1.0, true],
      [65, 'B', 1.0, true],
      [66, 'B+', 1.5, true],
      [75, 'B+', 1.5, true],
      [76, 'A', 2.0, true],
      [85, 'A', 2.0, true],
      [86, 'A+', 2.5, true],
      [100, 'A+', 2.5, true],
    ] as const)('maps %i%% -> %s (%s pts, passed=%s)', (percent, grade, points, passed) => {
      const band = gradeForPercent(percent);
      expect(band.grade).toBe(grade);
      expect(band.points).toBe(points);
      expect(band.passed).toBe(passed);
    });

    it('rounds half up before mapping', () => {
      expect(gradeForPercent(49.5).grade).toBe('C');
      expect(gradeForPercent(49.49).grade).toBe('D+');
      expect(gradeForPercent(85.5).grade).toBe('A+');
    });
  });

  describe('isPass', () => {
    it('returns false below 50 and true at or above 50', () => {
      expect(isPass(0)).toBe(false);
      expect(isPass(44)).toBe(false);
      expect(isPass(45)).toBe(false);
      expect(isPass(49)).toBe(false);
      expect(isPass(49.4)).toBe(false);
      expect(isPass(49.5)).toBe(true);
      expect(isPass(50)).toBe(true);
      expect(isPass(86)).toBe(true);
      expect(isPass(100)).toBe(true);
    });
  });

  describe('gapToPass', () => {
    it('returns points needed to reach 50% or 0 if already passing', () => {
      expect(gapToPass(45)).toBe(5);
      expect(gapToPass(49)).toBe(1);
      expect(gapToPass(50)).toBe(0);
      expect(gapToPass(76)).toBe(0);
    });
  });
});
