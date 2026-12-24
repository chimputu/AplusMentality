'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bot, BookOpen, GraduationCap, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';

export type AuthMode = 'sign-in' | 'sign-up';

interface AuthGlassShellProps {
  /** Explicit mode (used by tests/direct renders). Defaults to path-derived. */
  mode?: AuthMode;
  children: ReactNode;
}

const FEATURES = [
  {
    icon: Bot,
    title: 'AI Study Assistant',
    description: '24/7 smart tutoring and exam prep',
  },
  {
    icon: BookOpen,
    title: 'Curated Courses & Past Papers',
    description: 'Slides, video lectures, and real exam papers',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Tutors & Assessments',
    description: 'Interactive quizzes and academic mentorship',
  },
] as const;

const TABS: { key: AuthMode; label: string; href: string }[] = [
  { key: 'sign-in', label: 'Sign In', href: '/sign-in' },
  { key: 'sign-up', label: 'Register', href: '/sign-up' },
];

function BrandLockup() {
  return (
    <div className="flex flex-col gap-0">
      <Logo />
      <span className="-mt-1 text-xs font-medium text-muted-foreground">
        University Platform
      </span>
    </div>
  );
}

function AuthTabToggle({ mode }: { mode: AuthMode }) {
  return (
    <div
      role="tablist"
      aria-label="Authentication"
      className="mx-auto mb-3.5 flex w-full max-w-[280px] rounded-full bg-slate-100 p-1"
    >
      {TABS.map((tab) => {
        const active = mode === tab.key;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            role="tab"
            aria-selected={active}
            aria-current={active ? 'page' : undefined}
            className="relative flex min-h-[44px] flex-1 items-center justify-center rounded-full px-3.5 py-1.5 text-sm font-medium"
          >
            {active && (
              <motion.span
                layoutId="auth-tab-pill"
                className="absolute inset-0 rounded-full bg-white shadow-sm"
                transition={{ type: 'spring', bounce: 0.18, duration: 0.45 }}
              />
            )}
            <span
              className={`relative z-10 transition-colors ${
                active ? 'text-slate-900' : 'text-muted-foreground hover:text-slate-800'
              }`}
            >
              {tab.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

/**
 * Split-screen sign-in / register shell, presented as a compact centered
 * card (~800px max-width, 16px radius) on a `#F8FAFC` canvas with a faint dot grid.
 *
 * Desktop: 46/54 grid inside the card — left `#F8FAFC` showcase panel
 * (vertically centered, headline and feature cards);
 * right white panel with the animated Sign In / Register pill toggle
 * and the Clerk form centered at `max-w-sm`.
 * Mobile: single column with a compact brand header.
 *
 * Mounted from `app/(auth)/layout.tsx`, so it persists across
 * /sign-in <-> /sign-up navigation: the pill (`layoutId`) glides between
 * tabs and the form body cross-slides via AnimatePresence.
 */
export function AuthGlassShell({ mode: modeProp, children }: AuthGlassShellProps) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const mode: AuthMode =
    modeProp ?? (pathname?.startsWith('/sign-up') ? 'sign-up' : 'sign-in');

  // Travelling to Register slides in from the right (+16); travelling back
  // to Sign In slides in from the left (-16). The exiting form uses the
  // opposite offset, so both forms flow in the direction of travel.
  const enterX = reduceMotion ? 0 : mode === 'sign-up' ? 16 : -16;
  const exitX = reduceMotion ? 0 : -enterX;

  return (
    <div
      className="flex min-h-screen w-full items-center justify-center bg-background p-3 text-slate-900 sm:p-4"
      style={{
        backgroundImage: 'radial-gradient(circle, #dbe4f0 1px, transparent 1px)',
        backgroundSize: '22px 22px',
      }}
    >
      <div className="grid w-full max-w-[880px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[48fr_52fr]">
      {/* Left: App Showcase */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-b border-slate-200 bg-slate-50/80 p-7 lg:flex lg:border-b-0 lg:border-r lg:p-8">
        <div className="relative">
          <BrandLockup />
        </div>

        <div className="relative my-5 max-w-md">
          <h1 className="mb-1.5 text-xl font-bold leading-tight tracking-tight text-slate-900">
            Master Your University Journey.
          </h1>
          <p className="mb-4 text-[13px] leading-relaxed text-slate-600">
            All-in-one academic platform for Zambian university students,
            lecturers, and tutors.
          </p>

          <ul className="space-y-2.5">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <li
                key={title}
                className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 shadow-xs"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold leading-tight text-slate-900">
                    {title}
                  </span>
                  <span className="block whitespace-nowrap text-xs leading-tight text-slate-500">
                    {description}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-xs">
            <GraduationCap className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Trusted across Zambian Universities
          </span>
        </div>
      </aside>

      {/* Right: Interactive Auth Form */}
      <main className="flex flex-col items-center justify-center bg-white p-5 sm:p-6 lg:p-8">
        <header className="mb-4 flex w-full items-center justify-between lg:hidden">
          <BrandLockup />
          <ThemeToggle isSignedIn={false} className="flex min-h-11 min-w-11 items-center justify-center" />
        </header>

          <div className="mx-auto w-full max-w-[360px]">
            <AuthTabToggle mode={mode} />

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={{ x: enterX, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: exitX, opacity: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                {children}
              </motion.div>
            </AnimatePresence>

            <p className="mt-3.5 text-center text-xs leading-relaxed text-muted-foreground text-balance">
              By continuing you agree to our{' '}
              <Link
                href="/terms-of-service"
                className="whitespace-nowrap underline underline-offset-4 hover:text-foreground"
              >
                Terms of Service
              </Link>{' '}
              and{' '}
              <span className="whitespace-nowrap">
                <Link
                  href="/privacy-policy"
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  Privacy Policy
                </Link>
                .
              </span>
            </p>
          </div>
      </main>
      </div>
    </div>
  );
}
