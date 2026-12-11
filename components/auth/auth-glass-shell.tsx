'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, GraduationCap, ShieldCheck, Sparkles } from 'lucide-react';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';

interface AuthGlassShellProps {
  mode: 'sign-in' | 'sign-up';
  children: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: BookOpen,
    title: 'Curated University Resources',
    description: 'Past papers, lecture slides, and course notes organized by programme and semester.',
  },
  {
    icon: GraduationCap,
    title: 'Verified Tutors & Lecturers',
    description: 'Connect with institution-verified tutors and structured course assessments.',
  },
  {
    icon: Sparkles,
    title: 'AI Study Assistant',
    description: 'Instant explanations, exam prep guidance, and personalized study support.',
  },
  {
    icon: ShieldCheck,
    title: 'Institution-Scoped Security',
    description: 'Verified email sign-in and role-based access tailored to your university.',
  },
];

export function AuthGlassShell({ mode, children }: AuthGlassShellProps) {
  const isSignIn = mode === 'sign-in';

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-slate-100 via-blue-50/70 to-indigo-100/70 text-foreground dark:from-[#060913] dark:via-[#0b1326] dark:to-[#0f172a]">
      {/* Decorative static ambient glow (non-scrolling, zero animation for motion safety) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-blue-500/15 blur-3xl dark:bg-blue-500/20" />
        <div className="absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-indigo-500/15 blur-3xl dark:bg-indigo-500/20" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-5 sm:px-6 lg:px-8">
        {/* Compact Liquid Glass Header */}
        <header className="w-full">
          <LiquidGlass
            variant="adaptive"
            disableRefraction
            radius={999}
            className="mx-auto w-full max-w-5xl shadow-lg"
            contentClassName="flex items-center justify-between px-4 py-2 sm:px-5"
          >
            <div className="flex items-center gap-3">
              <Logo />
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Home</span>
              </Link>
              <ThemeToggle />
            </div>
          </LiquidGlass>
        </header>

        {/* Main 2-column Auth Layout */}
        <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-10 py-10 lg:grid-cols-12 lg:py-14">
          {/* Editorial context column */}
          <section className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/85 px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm">
              <span>🇿🇲</span>
              <span>Zambian University Learning Platform</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
                {isSignIn
                  ? 'Welcome back to A+ Mentality'
                  : 'Start your A+ journey today'}
              </h1>
              <p className="max-w-lg text-base text-muted-foreground">
                {isSignIn
                  ? 'Sign in to access your university courses, assessments, past papers, and study assistant.'
                  : 'Create your account to join your university, track progress, and collaborate with verified tutors.'}
              </p>
            </div>

            <ul className="hidden space-y-3.5 pt-2 lg:block">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.title}
                    className="flex items-start gap-3.5 rounded-2xl border border-border/80 bg-card/80 p-3.5 shadow-sm"
                  >
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{item.title}</p>
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Embedded Clerk Auth Component */}
          <section className="flex w-full justify-center lg:col-span-6 lg:justify-end">
            {children}
          </section>
        </main>

        {/* Footer */}
        <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} A+ Mentality. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy-policy" className="hover:text-foreground underline-offset-4 hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-foreground underline-offset-4 hover:underline">
              Terms of Service
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
