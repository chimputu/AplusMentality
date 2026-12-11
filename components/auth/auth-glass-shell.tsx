'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';

interface AuthGlassShellProps {
  mode: 'sign-in' | 'sign-up';
  children: ReactNode;
}

/**
 * Standard, clean enterprise authentication shell.
 * Single focused centered card with crisp borders, >= 44px touch targets,
 * 100dvh viewport height, and zero clutter or promotional banners.
 */
export function AuthGlassShell({ children }: AuthGlassShellProps) {
  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col bg-slate-50 text-foreground dark:bg-[#090b10]">
      {/* Subtle top ambient Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-blue-600/[0.05] to-transparent dark:from-blue-500/[0.08]"
      />

      {/* Minimal Header */}
      <header className="relative z-10 w-full border-b border-slate-200/80 bg-white/90 dark:border-neutral-800/80 dark:bg-[#0d1017]/90">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-slate-100 hover:text-foreground dark:hover:bg-neutral-800"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Home</span>
            </Link>
            <ThemeToggle className="min-h-[44px] min-w-[44px] flex items-center justify-center" />
          </div>
        </div>
      </header>

      {/* Centered Auth Card */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full max-w-[440px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-neutral-800 dark:bg-[#121212]">
          {children}
        </div>
      </main>

      {/* Compact Legal Footer */}
      <footer
        className="relative z-10 w-full py-4 text-xs text-muted-foreground"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 sm:justify-between sm:px-6">
          <span>© {new Date().getFullYear()} A+ Mentality</span>
          <div className="flex items-center gap-4">
            <Link
              href="/privacy-policy"
              className="inline-flex min-h-[36px] items-center hover:text-foreground hover:underline underline-offset-4"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-of-service"
              className="inline-flex min-h-[36px] items-center hover:text-foreground hover:underline underline-offset-4"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
