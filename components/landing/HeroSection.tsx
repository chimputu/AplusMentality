'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { ArrowRight, BookOpen, CheckCircle2, Menu, Search, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';

interface HeroSectionProps {
  isSignedIn?: boolean;
}

const AUDIENCE_LINKS = [
  { label: 'For Students', href: '#courses' },
  { label: 'For Tutors', href: '#become-a-tutor' },
  { label: 'For Universities', href: '/universities' },
] as const;

export function HeroSection({ isSignedIn = false }: HeroSectionProps) {
  const reduceMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const heroVisualRef = useRef<HTMLDivElement | null>(null);

  // Gentle pointer-driven 3D tilt for the hero illustration
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 120, damping: 20 });
  const springY = useSpring(pointerY, { stiffness: 120, damping: 20 });
  const rotateY = useTransform(springX, [-0.5, 0.5], reduceMotion ? [0, 0] : [-4.5, 4.5]);
  const rotateX = useTransform(springY, [-0.5, 0.5], reduceMotion ? [0, 0] : [3.5, -3.5]);
  const layerShiftX = useTransform(springX, [-0.5, 0.5], reduceMotion ? [0, 0] : [-10, 10]);
  const layerShiftY = useTransform(springY, [-0.5, 0.5], reduceMotion ? [0, 0] : [-8, 8]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 140);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduceMotion || !heroVisualRef.current) return;
    const rect = heroVisualRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  }

  function handlePointerLeave() {
    pointerX.set(0);
    pointerY.set(0);
  }

  return (
    <>
      {/* 1. Slim dark top bar */}
      <div className="w-full bg-slate-950 text-slate-200 border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-8 h-9 text-xs font-medium overflow-x-auto">
          {AUDIENCE_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="whitespace-nowrap py-1 text-slate-300 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-sm"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>

      {/* 2. Primary Header (full) */}
      <header className="w-full bg-background border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 sm:gap-5 px-4 sm:px-6 lg:px-8 h-16">
          <div className="flex items-center gap-4 min-w-0 shrink-0">
            <Logo />
          </div>

          {/* Wide rounded course search */}
          <form
            action="/search"
            method="get"
            role="search"
            className="hidden md:flex flex-1 max-w-xl items-center"
          >
            <label htmlFor="landing-course-search" className="sr-only">
              Search courses, past papers, or topics
            </label>
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="landing-course-search"
                type="search"
                name="q"
                placeholder="What do you want to study?"
                className="h-10 w-full rounded-full border border-border bg-muted/60 pl-10 pr-24 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-background focus:outline-none focus:ring-2 focus:ring-primary/25 transition"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Search
              </button>
            </div>
          </form>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <ThemeToggle
                isSignedIn={isSignedIn}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-foreground hover:bg-muted"
              />
            </div>
            <Link
              href="/sign-in"
              className="hidden sm:inline-flex min-h-9 items-center px-3 text-sm font-medium text-primary hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
            >
              Log in
            </Link>
            <Link
              href="/sign-up"
              className="inline-flex min-h-9 items-center rounded-full bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Join free
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-foreground hover:bg-muted md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile search & menu */}
        <div className="border-t border-border px-4 py-2.5 md:hidden">
          <form action="/search" method="get" role="search" className="relative">
            <label htmlFor="landing-course-search-mobile" className="sr-only">
              Search courses
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="landing-course-search-mobile"
              type="search"
              name="q"
              placeholder="What do you want to study?"
              className="h-10 w-full rounded-full border border-border bg-muted/60 pl-9 pr-20 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:bg-background focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
            <button
              type="submit"
              className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
            >
              Search
            </button>
          </form>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-border bg-background px-4 py-3 space-y-1 md:hidden"
          >
            <Link
              href="/sign-in"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
            >
              Log in
            </Link>
            <Link
              href="/courses"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
            >
              Courses
            </Link>
            <Link
              href="/universities"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
            >
              Universities
            </Link>
            <Link
              href="/blog"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
            >
              Blog &amp; News
            </Link>
            <div className="pt-1 px-2">
              <ThemeToggle
                isSignedIn={isSignedIn}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-foreground hover:bg-muted"
              />
            </div>
          </nav>
        )}
      </header>

      {/* 2b. Slim sticky header shown only after scrolling */}
      <div
        aria-hidden={!scrolled}
        className={`fixed inset-x-0 top-0 z-40 border-b border-border bg-background/95 backdrop-blur-md shadow-xs transition-transform duration-200 motion-reduce:transition-none ${
          scrolled ? 'translate-y-0' : '-translate-y-full pointer-events-none'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-12">
          <Logo />
          <Link
            href="/sign-up"
            tabIndex={scrolled ? 0 : -1}
            className="inline-flex min-h-8 items-center rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Join free
          </Link>
        </div>
      </div>

      {/* 3. Blue Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0b2a6b] via-[#1342a1] to-[#1d5bd6] text-white">
        {/* Subtle decorative grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.14),transparent_50%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_70%_at_70%_45%,#000_25%,transparent_100%)]"
        />

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          {/* Left column */}
          <div className="lg:col-span-6 space-y-5 text-center lg:text-left">
            <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight leading-[1.1] text-balance">
              Your Goal. Our Tools. Your A+ Result.
            </h1>
            <p className="mx-auto lg:mx-0 max-w-lg text-base sm:text-lg text-blue-100 leading-relaxed">
              Structured course materials, past exam papers, practice assessments, and tutors
              built for university students in Zambia.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2">
              <Link
                href="/sign-up"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-semibold text-blue-950 shadow-lg hover:bg-blue-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-900"
              >
                Get Started
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="#courses"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/35 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-xs hover:bg-white/20 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Explore courses
              </Link>
            </div>
          </div>

          {/* Right column: layered 3D illustration */}
          <div
            ref={heroVisualRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="lg:col-span-6 mx-auto w-full max-w-xl"
            style={{ perspective: 1200 }}
          >
            <motion.div
              style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
              className="relative"
            >
              {/* Soft back shadow frame */}
              <div
                aria-hidden="true"
                className="absolute -inset-3 rounded-3xl bg-white/10 blur-xl"
                style={{ transform: 'translateZ(-24px)' }}
              />

              {/* Real library photograph */}
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/25 bg-slate-900 shadow-2xl">
                <Image
                  src="/photos/hero-student-library.jpg"
                  alt="Student working on a laptop beside a library window with green trees visible outside"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 560px"
                  className="object-cover object-center"
                />
              </div>

              {/* Gentle floating depth accents (no invented stats) */}
              <motion.div
                aria-hidden="true"
                style={{ x: layerShiftX, y: layerShiftY, transform: 'translateZ(28px)' }}
                className="hidden sm:flex items-center gap-2 rounded-xl border border-white/60 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-900 shadow-lg absolute -bottom-4 -left-4"
              >
                <BookOpen className="h-4 w-4 text-primary" />
                Past papers &amp; notes
              </motion.div>
              <motion.div
                aria-hidden="true"
                style={{
                  x: useTransform(layerShiftX, (v) => -v * 0.8),
                  y: useTransform(layerShiftY, (v) => -v * 0.8),
                  transform: 'translateZ(36px)',
                }}
                className="hidden sm:flex items-center gap-2 rounded-xl border border-white/60 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-900 shadow-lg absolute -top-3 -right-3"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Practice &amp; feedback
              </motion.div>
            </motion.div>
          </div>
        </div>

        {/* Subtle geometric accent strip inspired by Zambian textile patterns */}
        <div
          aria-hidden="true"
          className="h-1 w-full opacity-80"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #16a34a 0px, #16a34a 24px, #f59e0b 24px, #f59e0b 32px, #0f172a 32px, #0f172a 48px, #dc2626 48px, #dc2626 56px, #2563eb 56px, #2563eb 88px)',
          }}
        />
      </section>
    </>
  );
}
