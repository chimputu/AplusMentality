'use client';

import type { ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import {
  BadgeCheck,
  Box,
  Building2,
  Calendar,
  CloudSun,
  Moon,
  PartyPopper,
  Sparkles,
  Sun,
  Sunset,
} from 'lucide-react';
import {
  getDashboardGreeting,
  getZonedGregorianDateParts,
  type DayPeriod,
  type HolidayTheme,
} from '@/lib/dashboard/greeting';

export interface GreetingHeroBannerProps {
  greetingName: string;
  roleLabel: string;
  scopeLabel: string;
  institutionVerified?: boolean | null;
  isPlatformAdmin: boolean;
  isAdmin: boolean;
  subtitle: string;
  actions: ReactNode;
}

// Re-check every minute so Morning -> Afternoon -> Evening flips live in Africa/Lusaka time.
const subscribeMinute = (onStoreChange: () => void) => {
  const id = window.setInterval(onStoreChange, 60_000);
  return () => window.clearInterval(id);
};

const getMinuteBucket = () => {
  const p = getZonedGregorianDateParts(new Date());
  return `${p.year}-${p.monthIndex}-${p.day}-${p.hour}`;
};

function heroGradient(period: DayPeriod, holidayTheme?: HolidayTheme): string {
  if (holidayTheme === 'festive') {
    return 'from-amber-50/90 via-rose-50/45 to-card dark:from-amber-950/35 dark:via-rose-950/20 dark:to-card';
  }
  if (holidayTheme === 'celebration') {
    return 'from-emerald-50/85 via-amber-50/45 to-card dark:from-emerald-950/30 dark:via-amber-950/20 dark:to-card';
  }
  if (holidayTheme === 'heritage') {
    return 'from-amber-50/80 via-emerald-50/35 to-card dark:from-amber-950/30 dark:via-emerald-950/15 dark:to-card';
  }
  if (holidayTheme === 'warm') {
    return 'from-rose-50/85 via-pink-50/35 to-card dark:from-rose-950/30 dark:via-pink-950/15 dark:to-card';
  }

  switch (period) {
    case 'morning':
      return 'from-amber-50/80 via-sky-50/40 to-card dark:from-amber-950/30 dark:via-sky-950/20 dark:to-card';
    case 'afternoon':
      return 'from-sky-50/80 via-blue-50/40 to-card dark:from-sky-950/30 dark:via-blue-950/20 dark:to-card';
    case 'evening':
      return 'from-orange-50/75 via-indigo-50/40 to-card dark:from-orange-950/25 dark:via-indigo-950/25 dark:to-card';
    case 'night':
      return 'from-indigo-50/80 via-slate-50/50 to-card dark:from-indigo-950/40 dark:via-slate-900/60 dark:to-card';
  }
}

function PeriodIcon({ period, className }: { period: DayPeriod; className?: string }) {
  switch (period) {
    case 'morning':
      return <Sun className={className} aria-hidden="true" />;
    case 'afternoon':
      return <CloudSun className={className} aria-hidden="true" />;
    case 'evening':
      return <Sunset className={className} aria-hidden="true" />;
    case 'night':
      return <Moon className={className} aria-hidden="true" />;
  }
}

function DecorativeBackdrop({ period, isFestive }: { period: DayPeriod; isFestive: boolean }) {
  if (isFestive) {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 280 180"
        className="pointer-events-none absolute -top-2 right-0 h-44 w-72 opacity-80 dark:opacity-45"
        fill="none"
      >
        <circle cx="240" cy="24" r="78" fill="url(#festive-glow)" />
        {/* Soft confetti ribbons & dots */}
        <path d="M188 18c10 8 2 20 14 26" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
        <path d="M222 14c-8 10 8 18 2 28" stroke="#ec4899" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
        <path d="M254 42c-12 6-6 20-16 26" stroke="#6366f1" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
        <circle cx="176" cy="48" r="3.5" fill="#fb7185" opacity="0.75" />
        <circle cx="212" cy="56" r="2.8" fill="#38bdf8" opacity="0.75" />
        <circle cx="246" cy="18" r="3.2" fill="#fbbf24" opacity="0.8" />
        <circle cx="264" cy="74" r="2.5" fill="#a78bfa" opacity="0.7" />
        <path d="M236 62l2.5 5 5 2.5-5 2.5-2.5 5-2.5-5-5-2.5 5-2.5z" fill="#f59e0b" opacity="0.75" />
        <defs>
          <radialGradient id="festive-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(240 24) rotate(90) scale(78)">
            <stop stopColor="#fcd34d" stopOpacity="0.45" />
            <stop offset="1" stopColor="#fda4af" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
    );
  }

  const color =
    period === 'morning'
      ? '#fbbf24'
      : period === 'afternoon'
        ? '#38bdf8'
        : period === 'evening'
          ? '#fb923c'
          : '#818cf8';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 160"
      className="pointer-events-none absolute -top-4 right-0 h-40 w-60 opacity-65 dark:opacity-35"
      fill="none"
    >
      <circle cx="210" cy="24" r="82" fill={color} fillOpacity="0.18" />
      <circle cx="210" cy="24" r="52" fill={color} fillOpacity="0.18" />
      {period === 'night' ? (
        <>
          <circle cx="152" cy="40" r="2.2" fill="#c7d2fe" />
          <circle cx="178" cy="22" r="1.8" fill="#e0e7ff" />
          <circle cx="164" cy="64" r="1.5" fill="#a5b4fc" />
        </>
      ) : (
        <path
          d="M150 0L198 18M166 56L200 32M190 92L208 46"
          stroke={color}
          strokeOpacity="0.28"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

const iconColorByPeriod: Record<DayPeriod, string> = {
  morning: 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300',
  afternoon: 'bg-sky-100 text-sky-600 dark:bg-sky-900/40 dark:text-sky-300',
  evening: 'bg-orange-100 text-orange-600 dark:bg-orange-900/40 dark:text-orange-300',
  night: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300',
};

export function GreetingHeroBanner({
  greetingName,
  roleLabel,
  scopeLabel,
  institutionVerified,
  isPlatformAdmin,
  isAdmin,
  subtitle,
  actions,
}: GreetingHeroBannerProps) {
  const bucket = useSyncExternalStore(subscribeMinute, getMinuteBucket, () => null);
  const greeting = bucket ? getDashboardGreeting(new Date()) : null;

  const hasName = Boolean(greetingName && greetingName !== 'there');
  const headingText = greeting
    ? hasName
      ? `${greeting.salutation}, ${greetingName}!`
      : `${greeting.salutation}!`
    : hasName
      ? `Welcome back, ${greetingName}!`
      : 'Welcome back!';

  const bgGradient = greeting
    ? heroGradient(greeting.period, greeting.holiday?.theme)
    : 'from-card to-card';

  return (
    <section
      className={`relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br ${bgGradient} p-3 shadow-xs sm:p-5`}
    >
      {greeting ? (
        <DecorativeBackdrop
          period={greeting.period}
          isFestive={
            greeting.holiday?.theme === 'festive' ||
            greeting.holiday?.theme === 'celebration' ||
            greeting.holiday?.theme === 'warm'
          }
        />
      ) : null}

      <div className="relative z-10 flex flex-col gap-3.5 sm:gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {headingText}
            </h1>
            {greeting ? (
              <span
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${iconColorByPeriod[greeting.period]}`}
                title={greeting.periodLabel}
              >
                <PeriodIcon period={greeting.period} className="h-4 w-4" />
              </span>
            ) : null}
          </div>

          {greeting?.holiday ? (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <PartyPopper className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
              <span>{greeting.holiday.greeting}</span>
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
            </p>
          ) : null}

          {greeting ? (
            <p className="mt-1 text-[13px] text-muted-foreground">
              {greeting.message}{' '}
              <span className="mx-1 text-border" aria-hidden="true">
                •
              </span>
              <span className="font-medium text-foreground/80">{greeting.formattedDate}</span>
            </p>
          ) : null}

          {/* Time, weekday & holiday status pills */}
          {greeting ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-card/80 px-2.5 py-0.5 text-[11px] font-medium text-foreground backdrop-blur-xs">
                <PeriodIcon period={greeting.period} className="h-3 w-3 text-amber-500" />
                {greeting.periodLabel}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-card/80 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground backdrop-blur-xs">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {greeting.weekday}
              </span>
              {greeting.holiday ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/70 bg-amber-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {greeting.holiday.name}
                  {greeting.holiday.isPublicHoliday ? ' (Holiday)' : ''}
                </span>
              ) : null}
            </div>
          ) : null}

          {/* Role & scope badges */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                isPlatformAdmin || isAdmin
                  ? 'bg-amber-100/90 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                  : 'border border-border bg-muted text-foreground'
              }`}
            >
              {isPlatformAdmin ? (
                <Box className="h-3 w-3" aria-hidden="true" />
              ) : isAdmin ? (
                <Building2 className="h-3 w-3" aria-hidden="true" />
              ) : null}
              {roleLabel}
            </span>
            <span className="rounded-full border border-border bg-card/80 px-2.5 py-0.5 text-[11px] font-medium text-foreground">
              {scopeLabel}
            </span>
            {institutionVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-bg px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:text-success">
                <BadgeCheck className="h-3 w-3" aria-hidden="true" /> Verified
              </span>
            ) : null}
          </div>

          <p className="mt-2 max-w-xl text-[13px] text-muted-foreground">{subtitle}</p>
        </div>

        <div className="hide-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:gap-2 lg:shrink-0 lg:flex-nowrap lg:justify-end">
          {actions}
        </div>
      </div>
    </section>
  );
}
