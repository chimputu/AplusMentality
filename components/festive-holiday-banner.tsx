'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowRight, Gift, Snowflake, X } from 'lucide-react';

const DISMISS_KEY = 'aplus:holiday-banner-2026-27-dismissed';
const EMPTY_SUBSCRIBE = () => () => {};

const FAIRY_LIGHTS = [
  { color: '#fde047', delay: '0s' },
  { color: '#f87171', delay: '0.4s' },
  { color: '#34d399', delay: '0.8s' },
  { color: '#fbbf24', delay: '1.2s' },
  { color: '#60a5fa', delay: '1.6s' },
  { color: '#f87171', delay: '0.2s' },
  { color: '#fde047', delay: '0.6s' },
  { color: '#34d399', delay: '1.0s' },
  { color: '#fbbf24', delay: '1.4s' },
  { color: '#60a5fa', delay: '1.8s' },
  { color: '#fde047', delay: '0.3s' },
  { color: '#f87171', delay: '0.7s' },
];

const SNOWFLAKES = [
  { left: '4%', size: 12, duration: '7s', delay: '0s' },
  { left: '14%', size: 10, duration: '9s', delay: '1.2s' },
  { left: '28%', size: 14, duration: '8s', delay: '0.5s' },
  { left: '46%', size: 11, duration: '10s', delay: '1.8s' },
  { left: '63%', size: 13, duration: '7.5s', delay: '0.9s' },
  { left: '78%', size: 10, duration: '9.5s', delay: '0.3s' },
  { left: '91%', size: 12, duration: '8.5s', delay: '1.5s' },
];

/** Returns true through 1 January 2027 (December 2026 and Jan 1, 2027 inclusive). */
export function isHolidaySeason(date: Date = new Date()): boolean {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  const day = date.getDate();
  if (year < 2026) return false;
  if (year === 2026) return month === 11;
  if (year === 2027) return month === 0 && day <= 1;
  return false;
}

function getHolidayBannerSnapshot(): boolean {
  if (!isHolidaySeason()) return false;
  try {
    return window.localStorage.getItem(DISMISS_KEY) !== '1';
  } catch {
    return true;
  }
}

function FestiveTreeEmblem() {
  return (
    <svg
      viewBox="0 0 40 44"
      className="h-9 w-9 shrink-0 drop-shadow-sm"
      aria-hidden="true"
    >
      {/* Top star */}
      <path
        d="M20 2 L22.1 7.2 L27.6 7.5 L23.3 11 L24.7 16.4 L20 13.4 L15.3 16.4 L16.7 11 L12.4 7.5 L17.9 7.2 Z"
        fill="#fde047"
      />
      {/* Tree tiers */}
      <polygon points="20,11 9,24 31,24" fill="#10b981" />
      <polygon points="20,18 6,33 34,33" fill="#059669" />
      {/* Trunk */}
      <rect x="17" y="33" width="6" height="8" rx="1.5" fill="#92400e" />
      {/* Ornaments */}
      <circle cx="16" cy="22" r="1.8" fill="#f87171" />
      <circle cx="24" cy="21" r="1.8" fill="#fde047" />
      <circle cx="13" cy="30" r="2" fill="#fde047" />
      <circle cx="20" cy="28" r="2" fill="#60a5fa" />
      <circle cx="27" cy="30" r="2" fill="#f87171" />
    </svg>
  );
}

export function FestiveHolidayBanner({
  variant = 'public',
}: {
  variant?: 'public' | 'dashboard';
}) {
  const [dismissed, setDismissed] = useState(false);
  const shouldShow = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    getHolidayBannerSnapshot,
    () => false,
  );

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage access errors
    }
  };

  if (dismissed || !shouldShow) return null;

  const ctaHref = variant === 'dashboard' ? '/materials' : '/courses';
  const ctaLabel = variant === 'dashboard' ? 'Browse Materials' : 'Explore Courses';

  return (
    <aside
      role="region"
      aria-label="Christmas and New Year Promotion"
      className="relative w-full overflow-hidden border-b border-amber-300/40 bg-gradient-to-r from-[#064e3b] via-[#881337] to-[#0f3d3e] text-white shadow-sm"
    >
      <style>{`
        @keyframes holiday-twinkle {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(0.85); }
        }
        @keyframes holiday-snowfall {
          0% { transform: translateY(-10px) rotate(0deg); opacity: 0; }
          15% { opacity: 0.7; }
          85% { opacity: 0.55; }
          100% { transform: translateY(84px) rotate(180deg); opacity: 0; }
        }
        .holiday-bulb {
          animation: holiday-twinkle 2.2s ease-in-out infinite;
        }
        .holiday-flake {
          animation: holiday-snowfall linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .holiday-bulb,
          .holiday-flake {
            animation: none;
          }
          .holiday-flake {
            opacity: 0.35;
            transform: translateY(18px);
          }
        }
      `}</style>

      {/* Subtle gold shimmer bar */}
      <div
        aria-hidden="true"
        className="h-0.5 w-full bg-gradient-to-r from-amber-300/20 via-amber-300 to-amber-300/20"
      />

      {/* Twinkling fairy string lights along top edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0.5 flex items-center justify-around px-4"
      >
        {FAIRY_LIGHTS.map((light, i) => (
          <span
            key={i}
            className="holiday-bulb block h-2 w-2 rounded-full"
            style={{
              backgroundColor: light.color,
              boxShadow: `0 0 8px 2px ${light.color}`,
              animationDelay: light.delay,
            }}
          />
        ))}
      </div>

      {/* Falling snowflakes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {SNOWFLAKES.map((flake, i) => (
          <Snowflake
            key={i}
            className="holiday-flake absolute top-0 text-white/45"
            style={{
              left: flake.left,
              width: flake.size,
              height: flake.size,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
            }}
          />
        ))}
      </div>

      {/* Banner content */}
      <div className="relative z-10 mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6">
        <div className="flex min-w-0 items-center gap-3 pr-8 sm:pr-0">
          <div className="hidden rounded-xl border border-amber-200/30 bg-white/10 p-1.5 backdrop-blur-xs sm:flex">
            <FestiveTreeEmblem />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/40 bg-amber-300/20 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-amber-100 uppercase">
                Holiday Special
              </span>
              <h2 className="text-sm font-bold tracking-tight text-white sm:text-base">
                Merry Christmas &amp; Happy New Year 2027!
              </h2>
            </div>
            <p className="mt-0.5 text-xs leading-snug text-emerald-50/90 sm:text-sm">
              Celebrate the season with A+Mentality — get ahead for the new semester with free past papers, notes &amp; verified tutoring.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
          <Link
            href={ctaHref}
            className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-400 px-4 py-1.5 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 sm:text-sm"
          >
            <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {ctaLabel}
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss holiday banner"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}

export default FestiveHolidayBanner;
