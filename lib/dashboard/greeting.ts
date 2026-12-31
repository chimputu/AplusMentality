export type DayPeriod = 'morning' | 'afternoon' | 'evening' | 'night';

export type HolidayTheme = 'festive' | 'celebration' | 'heritage' | 'warm' | 'calm';

export interface HolidayInfo {
  name: string;
  greeting: string;
  theme: HolidayTheme;
  isPublicHoliday: boolean;
}

export interface DashboardGreeting {
  period: DayPeriod;
  periodLabel: string;
  salutation: string;
  weekday: string;
  formattedDate: string;
  message: string;
  holiday: HolidayInfo | null;
}

/**
 * Computes Easter Sunday (Gregorian calendar) for any year using the
 * Anonymous Gregorian algorithm.
 */
export function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

function getNthWeekdayOfMonth(year: number, monthIndex: number, weekday: number, n: number): Date {
  const first = new Date(year, monthIndex, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, monthIndex, 1 + offset + (n - 1) * 7);
}

/**
 * Returns holiday metadata for the given local date, covering Zambian public
 * holidays (fixed + movable) and key international calendar dates.
 */
export function getHolidayForDate(date: Date): HolidayInfo | null {
  const year = date.getFullYear();
  const month = date.getMonth() + 1; // 1–12
  const day = date.getDate();

  // Fixed dates
  const key = `${month}-${day}`;
  const fixedHolidays: Record<string, HolidayInfo> = {
    '1-1': {
      name: "New Year's Day",
      greeting: "Happy New Year's Day!",
      theme: 'festive',
      isPublicHoliday: true,
    },
    '2-14': {
      name: "Valentine's Day",
      greeting: "Happy Valentine's Day!",
      theme: 'warm',
      isPublicHoliday: false,
    },
    '3-8': {
      name: "International Women's Day",
      greeting: "Happy International Women's Day!",
      theme: 'celebration',
      isPublicHoliday: true,
    },
    '3-12': {
      name: 'Youth Day',
      greeting: 'Happy Youth Day!',
      theme: 'celebration',
      isPublicHoliday: true,
    },
    '5-1': {
      name: 'Labour Day',
      greeting: 'Happy Labour Day!',
      theme: 'celebration',
      isPublicHoliday: true,
    },
    '5-25': {
      name: 'Africa Freedom Day',
      greeting: 'Happy Africa Freedom Day!',
      theme: 'heritage',
      isPublicHoliday: true,
    },
    '10-18': {
      name: 'Day of Prayer',
      greeting: 'National Day of Prayer',
      theme: 'calm',
      isPublicHoliday: true,
    },
    '10-24': {
      name: 'Independence Day',
      greeting: 'Happy Independence Day!',
      theme: 'celebration',
      isPublicHoliday: true,
    },
    '12-24': {
      name: 'Christmas Eve',
      greeting: 'Merry Christmas Eve!',
      theme: 'festive',
      isPublicHoliday: false,
    },
    '12-25': {
      name: 'Christmas Day',
      greeting: 'Merry Christmas!',
      theme: 'festive',
      isPublicHoliday: true,
    },
    '12-26': {
      name: 'Boxing Day',
      greeting: 'Happy Boxing Day!',
      theme: 'festive',
      isPublicHoliday: false,
    },
    '12-31': {
      name: "New Year's Eve",
      greeting: "Happy New Year's Eve!",
      theme: 'festive',
      isPublicHoliday: false,
    },
  };

  if (fixedHolidays[key]) {
    return fixedHolidays[key];
  }

  // Zambian movable weekday holidays
  const heroesDay = getNthWeekdayOfMonth(year, 6, 1, 1); // First Monday of July
  const unityDay = addDays(heroesDay, 1); // Tuesday following Heroes' Day
  const farmersDay = getNthWeekdayOfMonth(year, 7, 1, 1); // First Monday of August

  if (sameDay(date, heroesDay)) {
    return {
      name: "Heroes' Day",
      greeting: "Honouring Zambia's Heroes Today",
      theme: 'heritage',
      isPublicHoliday: true,
    };
  }
  if (sameDay(date, unityDay)) {
    return {
      name: 'Unity Day',
      greeting: 'Happy Unity Day!',
      theme: 'heritage',
      isPublicHoliday: true,
    };
  }
  if (sameDay(date, farmersDay)) {
    return {
      name: "Farmers' Day",
      greeting: "Happy Farmers' Day!",
      theme: 'heritage',
      isPublicHoliday: true,
    };
  }

  // Easter-based holidays
  const easter = getEasterSunday(year);
  if (sameDay(date, addDays(easter, -2))) {
    return {
      name: 'Good Friday',
      greeting: 'Wishing you a peaceful Good Friday',
      theme: 'calm',
      isPublicHoliday: true,
    };
  }
  if (sameDay(date, addDays(easter, -1))) {
    return {
      name: 'Holy Saturday',
      greeting: 'Wishing you a restful Holy Saturday',
      theme: 'calm',
      isPublicHoliday: true,
    };
  }
  if (sameDay(date, easter)) {
    return {
      name: 'Easter Sunday',
      greeting: 'Happy Easter Sunday!',
      theme: 'festive',
      isPublicHoliday: false,
    };
  }
  if (sameDay(date, addDays(easter, 1))) {
    return {
      name: 'Easter Monday',
      greeting: 'Happy Easter Monday!',
      theme: 'festive',
      isPublicHoliday: true,
    };
  }

  return null;
}

export function getDayPeriod(hour: number): DayPeriod {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAY_MESSAGES: Record<number, string> = {
  0: 'Recharge today and set your goals for the week ahead.',
  1: "Fresh week, fresh focus — let's make it count!",
  2: 'Keep the momentum going one lesson at a time.',
  3: "Midweek checkpoint — you're halfway through the week!",
  4: 'Almost there — stay consistent and finish strong.',
  5: 'Happy Friday! Wrap up your week with confidence.',
  6: 'Weekend study session — every small step adds up.',
};

const PERIOD_LABELS: Record<DayPeriod, { salutation: string; label: string }> = {
  morning: { salutation: 'Good morning', label: 'Morning' },
  afternoon: { salutation: 'Good afternoon', label: 'Afternoon' },
  evening: { salutation: 'Good evening', label: 'Evening' },
  night: { salutation: 'Good evening', label: 'Night' },
};

export const DEFAULT_TIME_ZONE = 'Africa/Lusaka';

interface ZonedGregorianParts {
  year: number;
  monthIndex: number; // 0–11
  day: number; // 1–31
  hour: number; // 0–23
  weekdayIndex: number; // 0–6 (Sun–Sat)
}

/**
 * Extracts Gregorian calendar date & 24-hour clock parts in the target IANA
 * timezone (defaults to Africa/Lusaka, CAT / UTC+2) so greetings and holidays
 * stay accurate even if a user's device timezone is misconfigured.
 */
export function getZonedGregorianDateParts(
  date: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
): ZonedGregorianParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    hourCycle: 'h23',
    weekday: 'long',
  });

  const parts = formatter.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? '';

  const year = Number(read('year'));
  const monthIndex = Number(read('month')) - 1;
  const day = Number(read('day'));
  const rawHour = Number(read('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const weekdayName = read('weekday');
  const weekdayIndex = Math.max(0, WEEKDAY_NAMES.indexOf(weekdayName as (typeof WEEKDAY_NAMES)[number]));

  return { year, monthIndex, day, hour, weekdayIndex };
}

/**
 * Builds the complete time-of-day, weekday, and Gregorian holiday-aware
 * greeting metadata for the dashboard hero banner in Africa/Lusaka time.
 */
export function getDashboardGreeting(
  date: Date = new Date(),
  timeZone: string = DEFAULT_TIME_ZONE,
): DashboardGreeting {
  const { year, monthIndex, day, hour, weekdayIndex } = getZonedGregorianDateParts(date, timeZone);
  const period = getDayPeriod(hour);
  const { salutation, label } = PERIOD_LABELS[period];
  const weekday = WEEKDAY_NAMES[weekdayIndex];
  const month = MONTH_NAMES[monthIndex];
  const formattedDate = `${weekday}, ${month} ${day}`;

  // Construct a local-midnight calendar Date for holiday lookups (date-only)
  const calendarDate = new Date(year, monthIndex, day);
  const holiday = getHolidayForDate(calendarDate);

  const message = holiday
    ? period === 'morning'
      ? 'Wishing you a wonderful day ahead!'
      : period === 'afternoon'
        ? 'Hope your celebration is going great!'
        : 'Wishing you a joyful evening!'
    : WEEKDAY_MESSAGES[weekdayIndex];

  return {
    period,
    periodLabel: label,
    salutation,
    weekday,
    formattedDate,
    message,
    holiday,
  };
}
