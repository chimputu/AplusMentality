'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Check } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';

export type AuthMode = 'sign-in' | 'sign-up';

interface AuthGlassShellProps {
  /** Explicit mode (used by tests/direct renders). Defaults to path-derived. */
  mode?: AuthMode;
  children: ReactNode;
}

const HIGHLIGHTS = [
  {
    title: 'Curated Courses & Past Papers',
    description: 'Slides, video lessons & open textbooks organised by course',
  },
  {
    title: 'Smart Practice Assessments',
    description: 'Timed quizzes, clear grading & instant revision feedback',
  },
  {
    title: 'Verified University Tutors',
    description: '1-on-1 & group support across Online, Physical or Hybrid',
  },
] as const;

const UNI_CRESTS = [
  { name: 'UNZA', src: '/universities/unza.png' },
  { name: 'CBU', src: '/universities/cbu.png' },
  { name: 'MU', src: '/universities/mu.png' },
  { name: 'KNU', src: '/universities/knu.png' },
  { name: 'UNILUS', src: '/universities/unilus.png' },
] as const;

const TABS: { key: AuthMode; label: string; href: string }[] = [
  { key: 'sign-in', label: 'Sign In', href: '/sign-in' },
  { key: 'sign-up', label: 'Register', href: '/sign-up' },
];

function AuthTabToggle({ mode }: { mode: AuthMode }) {
  return (
    <div
      role="tablist"
      aria-label="Authentication"
      className="mb-6 flex w-full rounded-xl bg-muted p-1"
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
            className="relative flex min-h-[40px] flex-1 items-center justify-center rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold"
          >
            {active && (
              <motion.span
                layoutId="auth-tab-pill"
                className="absolute inset-0 rounded-lg bg-card shadow-xs"
                transition={{ type: 'spring', bounce: 0.16, duration: 0.4 }}
              />
            )}
            <span
              className={`relative z-10 transition-colors ${
                active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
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
 * Full-bleed split-screen sign-in / register shell matching the A+ Mentality
 * landing page brand:
 * - Left (desktop): brand-blue panel with subtle faded African library photo,
 *   clean checkmark highlights, Back to Home link, and real Zambian university crests.
 * - Right: crisp light/dark-mode form panel with segmented Sign In / Register
 *   toggle and the Clerk authentication widget.
 */
export function AuthGlassShell({ mode: modeProp, children }: AuthGlassShellProps) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const mode: AuthMode =
    modeProp ?? (pathname?.startsWith('/sign-up') ? 'sign-up' : 'sign-in');

  const enterX = reduceMotion ? 0 : mode === 'sign-up' ? 14 : -14;
  const exitX = reduceMotion ? 0 : -enterX;

  return (
    <div className="grid min-h-dvh w-full grid-cols-1 bg-card text-foreground lg:grid-cols-[52fr_48fr]">
      {/* Left: Full-height Brand Showcase Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0b2a6b] via-[#1342a1] to-[#1d5bd6] p-10 text-white lg:flex xl:p-14">
        {/* Subtle faded student library photo */}
        <Image
          src="/photos/hero-student-library.jpg"
          alt=""
          aria-hidden="true"
          fill
          priority
          sizes="52vw"
          className="object-cover object-center opacity-[0.16] mix-blend-luminosity"
        />
        {/* Fine architectural grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:48px_48px]"
        />
        {/* Soft radial highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-sky-300/20 blur-3xl"
        />

        {/* Top Row: Brand & Back to Home */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <Logo variant="dark" />
            <span className="mt-1 text-[11px] font-medium text-blue-100/90">
              University Learning Platform
            </span>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-blue-50 backdrop-blur-xs hover:bg-white/20 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </Link>
        </div>

        {/* Center Hero Copy & Highlights */}
        <div className="relative z-10 my-8 max-w-lg">
          <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-blue-100">
            Built for Zambian Universities
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight xl:text-[2.75rem]">
            Master Your
            <br />
            University Journey.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-blue-100 sm:text-base">
            Structured courses, video lessons, past exam papers, practice quizzes, and verified
            tutors — all in one place.
          </p>

          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map(({ title, description }) => (
              <li key={title} className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald-300/40 bg-emerald-400/20 text-emerald-200"
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-white">{title}</span>
                  <span className="block text-xs text-blue-100/90 mt-0.5">{description}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bottom University Crest Stack */}
        <div className="relative z-10 flex items-center gap-3 border-t border-white/15 pt-5">
          <div className="flex items-center">
            {UNI_CRESTS.map((uni, i) => (
              <span
                key={uni.name}
                title={uni.name}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#1342a1] bg-white p-0.5 shadow-sm ${
                  i === 0 ? '' : '-ml-2'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={uni.src}
                  alt={uni.name}
                  width={26}
                  height={26}
                  className="h-full w-full rounded-full object-contain"
                />
              </span>
            ))}
          </div>
          <span className="text-xs font-medium text-blue-100">
            Used across 9+ Zambian universities
          </span>
        </div>
      </aside>

      {/* Right: Clean Light/Dark Form Panel */}
      <main className="flex flex-col justify-between bg-card p-5 sm:p-8 lg:justify-center lg:p-12">
        {/* Mobile Header */}
        <header className="mb-6 flex w-full items-center justify-between gap-2 lg:hidden">
          <Logo />
          <div className="flex items-center gap-1.5">
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1 rounded-full border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-muted transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Home
            </Link>
            <ThemeToggle
              isSignedIn={false}
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-muted"
            />
          </div>
        </header>

        <div className="mx-auto my-auto w-full max-w-[400px]">
          <AuthTabToggle mode={mode} />

          <div className="mb-5">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {mode === 'sign-in' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === 'sign-in'
                ? 'Sign in to continue to your courses and assessments.'
                : 'Join free to access courses, past papers, and practice quizzes.'}
            </p>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              initial={{ x: enterX, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: exitX, opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>

          <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
            By continuing, you agree to our{' '}
            <Link
              href="/terms-of-service"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary whitespace-nowrap"
            >
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link
              href="/privacy-policy"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary whitespace-nowrap"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
