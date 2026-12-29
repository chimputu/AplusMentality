import { describe, expect, it } from 'vitest';
import { isHolidaySeason } from './festive-holiday-banner';

describe('isHolidaySeason', () => {
  it('shows during December 2026', () => {
    expect(isHolidaySeason(new Date('2026-12-01T12:00:00'))).toBe(true);
    expect(isHolidaySeason(new Date('2026-12-29T12:00:00'))).toBe(true);
    expect(isHolidaySeason(new Date('2026-12-31T23:59:59'))).toBe(true);
  });

  it('shows on 1 January 2027', () => {
    expect(isHolidaySeason(new Date('2027-01-01T00:00:00'))).toBe(true);
    expect(isHolidaySeason(new Date('2027-01-01T23:59:59'))).toBe(true);
  });

  it('hides automatically after 1 January 2027', () => {
    expect(isHolidaySeason(new Date('2027-01-02T00:00:00'))).toBe(false);
    expect(isHolidaySeason(new Date('2027-01-07T12:00:00'))).toBe(false);
    expect(isHolidaySeason(new Date('2027-12-25T12:00:00'))).toBe(false);
    expect(isHolidaySeason(new Date('2028-01-01T12:00:00'))).toBe(false);
  });
});
