import { describe, expect, it } from 'vitest';
import {
  getDashboardGreeting,
  getDayPeriod,
  getEasterSunday,
  getHolidayForDate,
} from '../greeting';

describe('dashboard greeting engine', () => {
  it('predicts morning, afternoon, evening, and night periods accurately', () => {
    expect(getDayPeriod(6)).toBe('morning');
    expect(getDayPeriod(11)).toBe('morning');
    expect(getDayPeriod(12)).toBe('afternoon');
    expect(getDayPeriod(16)).toBe('afternoon');
    expect(getDayPeriod(17)).toBe('evening');
    expect(getDayPeriod(20)).toBe('evening');
    expect(getDayPeriod(22)).toBe('night');
    expect(getDayPeriod(2)).toBe('night');
  });

  it('detects Zambian and international fixed holidays', () => {
    expect(getHolidayForDate(new Date(2026, 11, 31))?.name).toBe("New Year's Eve");
    expect(getHolidayForDate(new Date(2026, 0, 1))?.name).toBe("New Year's Day");
    expect(getHolidayForDate(new Date(2026, 2, 12))?.name).toBe('Youth Day');
    expect(getHolidayForDate(new Date(2026, 4, 25))?.name).toBe('Africa Freedom Day');
    expect(getHolidayForDate(new Date(2026, 9, 24))?.name).toBe('Independence Day');
    expect(getHolidayForDate(new Date(2026, 11, 25))?.name).toBe('Christmas Day');
    expect(getHolidayForDate(new Date(2026, 6, 15))).toBeNull();
  });

  it('computes movable holidays (Heroes, Unity, Farmers, Easter)', () => {
    // 2026 Easter Sunday is April 5
    const easter2026 = getEasterSunday(2026);
    expect(easter2026.getFullYear()).toBe(2026);
    expect(easter2026.getMonth()).toBe(3);
    expect(easter2026.getDate()).toBe(5);

    expect(getHolidayForDate(new Date(2026, 3, 3))?.name).toBe('Good Friday');
    expect(getHolidayForDate(new Date(2026, 3, 6))?.name).toBe('Easter Monday');

    // 2026 first Monday of July is July 6 (Heroes' Day), July 7 is Unity Day
    expect(getHolidayForDate(new Date(2026, 6, 6))?.name).toBe("Heroes' Day");
    expect(getHolidayForDate(new Date(2026, 6, 7))?.name).toBe('Unity Day');

    // 2026 first Monday of August is August 3 (Farmers' Day)
    expect(getHolidayForDate(new Date(2026, 7, 3))?.name).toBe("Farmers' Day");
  });

  it('formats full greeting payload in Africa/Lusaka Gregorian time regardless of device timezone', () => {
    // 2026-12-31T06:56Z is 08:56 AM CAT (Thursday, Dec 31) in Zambia —
    // even when a user device is stuck on Pacific time (Dec 30, 10:56 PM).
    const nyeMorning = getDashboardGreeting(new Date('2026-12-31T06:56:00Z'));
    expect(nyeMorning.period).toBe('morning');
    expect(nyeMorning.salutation).toBe('Good morning');
    expect(nyeMorning.weekday).toBe('Thursday');
    expect(nyeMorning.formattedDate).toBe('Thursday, December 31');
    expect(nyeMorning.holiday?.greeting).toBe("Happy New Year's Eve!");
    expect(nyeMorning.message).toBe('Wishing you a wonderful day ahead!');

    // 2026-07-14T12:00Z is 14:00 CAT (Tuesday afternoon) in Zambia
    const regularTuesday = getDashboardGreeting(new Date('2026-07-14T12:00:00Z'));
    expect(regularTuesday.period).toBe('afternoon');
    expect(regularTuesday.salutation).toBe('Good afternoon');
    expect(regularTuesday.weekday).toBe('Tuesday');
    expect(regularTuesday.holiday).toBeNull();
    expect(regularTuesday.message).toMatch(/momentum/i);
  });
});
