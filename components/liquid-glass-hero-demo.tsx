"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, BookOpen, GraduationCap, Menu, Users, X } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Logo } from "@/components/Logo";

const NAV_LINKS = [
  { label: "Explore", href: "/explore" },
  { label: "For Students", href: "/#students" },
  { label: "For Tutors", href: "/#tutors" },
  { label: "For Institutions", href: "/#institutional-enquiry" },
  { label: "About", href: "/about" },
];

export default function LiquidGlassHeroDemo({
  isSignedIn,
}: {
  isSignedIn?: boolean;
} = {}) {
  const reduceMotion = useReducedMotion();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <section className="relative isolate overflow-hidden bg-white text-slate-950">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="A+ Mentality home" className="shrink-0">
            <Logo />
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-5 xl:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="inline-flex min-h-11 items-center text-sm font-medium text-slate-600 transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2 sm:flex">
            <ThemeToggle
              isSignedIn={isSignedIn}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100"
            />
            <Link href="/sign-in" className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100">
              Sign in
            </Link>
            <Link href="/sign-up" className="inline-flex min-h-11 items-center justify-center rounded-full bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2">
              Get Started
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 xl:hidden"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-main-navigation"
          >
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.nav
              id="mobile-main-navigation"
              aria-label="Mobile navigation"
              initial={reduceMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.18 }}
              className="overflow-hidden border-t border-slate-100 bg-white px-4 pb-4 xl:hidden"
            >
              <div className="mx-auto flex max-w-7xl flex-col gap-1 pt-2">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-12 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    {link.label}
                  </Link>
                ))}
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:hidden">
                  <Link href="/sign-in" onClick={() => setMobileMenuOpen(false)} className="flex min-h-11 items-center justify-center rounded-full border border-slate-200 text-sm font-semibold text-slate-700">
                    Sign in
                  </Link>
                  <Link href="/sign-up" onClick={() => setMobileMenuOpen(false)} className="flex min-h-11 items-center justify-center rounded-full bg-blue-600 px-4 text-sm font-semibold text-white">
                    Get Started
                  </Link>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[520px] bg-[radial-gradient(ellipse_at_top_right,_rgba(219,234,254,0.95),_transparent_62%)]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16 lg:px-8 lg:py-24">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 sm:text-sm">
            <GraduationCap className="size-4" aria-hidden="true" />
            A learning platform for academic progress
          </div>
          <h1 className="mt-6 text-4xl font-bold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
            A better way to <span className="text-blue-600">learn, teach</span> and grow.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            A+ Mentality brings students, tutors, lecturers and university administrators together through one learning environment designed to support academic progress.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/sign-up" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-blue-600 px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2">
              Get Started Free <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/explore" className="inline-flex min-h-12 items-center justify-center rounded-full border border-slate-300 bg-white px-7 py-3 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700">
              Explore the Platform
            </Link>
          </div>
          <p className="mt-5 text-sm text-slate-500">Start with learning resources and explore support when you need it.</p>
        </div>

        <div className="relative mx-auto w-full max-w-xl">
          <div className="absolute -inset-4 rounded-[2rem] bg-blue-100/70 blur-2xl" aria-hidden="true" />
          <div className="relative rounded-[1.75rem] border border-blue-100 bg-white p-5 shadow-[0_24px_70px_-30px_rgba(37,99,235,0.35)] sm:p-7">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">One learning space</p>
                <h2 className="mt-1 text-xl font-bold text-slate-950 sm:text-2xl">Built around your academic journey</h2>
              </div>
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <BookOpen className="size-5" aria-hidden="true" />
              </div>
            </div>
            <div className="mt-5 space-y-3">
              <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><BookOpen className="size-5" aria-hidden="true" /></span>
                <div><h3 className="font-semibold text-slate-900">Learn with structure</h3><p className="mt-1 text-sm leading-6 text-slate-600">Explore courses, study resources and assessments in one place.</p></div>
              </div>
              <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><Users className="size-5" aria-hidden="true" /></span>
                <div><h3 className="font-semibold text-slate-900">Connect through teaching</h3><p className="mt-1 text-sm leading-6 text-slate-600">Give tutors and lecturers tools to support learning.</p></div>
              </div>
              <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700"><GraduationCap className="size-5" aria-hidden="true" /></span>
                <div><h3 className="font-semibold text-slate-900">Support academic communities</h3><p className="mt-1 text-sm leading-6 text-slate-600">Make learning resources and academic coordination easier to access.</p></div>
              </div>
            </div>
            <p className="mt-5 text-xs leading-5 text-slate-500">Illustrative overview of platform areas — not a screenshot of a logged-in account.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
