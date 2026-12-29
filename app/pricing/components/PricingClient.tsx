'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Check,
  Minus,
  ChevronDown,
  ChevronUp,
  BookOpen,
  Users,
  MapPin,
  Monitor,
  ShieldCheck,
  CreditCard,
  Menu,
  X,
  ArrowRight,
  GraduationCap,
  Clock,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import AppFooter from '@/components/AppFooter';

const NAV_LINKS = [
  { label: 'Pricing', href: '/pricing' },
  { label: 'Universities', href: '/universities' },
  { label: 'Blog', href: '/blog' },
];

interface ComparisonRow {
  feature: string;
  note?: string;
  free: boolean | string;
  paid: boolean | string;
}

const comparisonGroups: { title: string; rows: ComparisonRow[] }[] = [
  {
    title: 'Study Materials & Courses',
    rows: [
      {
        feature: 'University course catalog & modules',
        free: true,
        paid: true,
      },
      {
        feature: 'Lecture slides (PDF & PPTX)',
        free: true,
        paid: true,
      },
      {
        feature: 'Video lessons & companion lectures',
        free: true,
        paid: true,
      },
      {
        feature: 'Past papers across all 7 categories',
        note: 'Exam Past Papers, Tests, Quizzes, Assignments, Labs, Tutorial Sheets & Revision Questions',
        free: true,
        paid: true,
      },
      {
        feature: 'Saved books & study library',
        free: true,
        paid: true,
      },
    ],
  },
  {
    title: 'Practice, Progress & Updates',
    rows: [
      {
        feature: 'Interactive quizzes & self-assessments',
        free: true,
        paid: true,
      },
      {
        feature: 'Course progress & readiness tracking',
        free: true,
        paid: true,
      },
      {
        feature: 'AI Study Assistant (basic Q&A)',
        free: true,
        paid: true,
      },
      {
        feature: 'University announcements & deadlines',
        free: true,
        paid: true,
      },
    ],
  },
  {
    title: 'Live Tutoring & Coaching',
    rows: [
      {
        feature: 'Online tutoring sessions',
        note: 'Video + screen sharing nationwide — same price as Physical & Hybrid',
        free: false,
        paid: 'K150–K250/course',
      },
      {
        feature: 'Physical campus tutoring',
        note: 'Same price as Online & Hybrid',
        free: false,
        paid: 'K150–K250/course',
      },
      {
        feature: 'Hybrid tutoring',
        note: 'Same price as Online & Physical',
        free: false,
        paid: 'K150–K250/course',
      },
      {
        feature: 'Group tutoring (2 or more students)',
        note: 'Per student per course (Online, Physical, or Hybrid)',
        free: false,
        paid: 'From K100/student',
      },
      {
        feature: 'Workload tiers (admin-assigned per course)',
        note: 'Unset courses show "K150 to K250, confirmed before you book"',
        free: false,
        paid: 'Standard K150 · Heavy K200 · Very heavy K250',
      },
    ],
  },
];

const plans = [
  {
    name: 'Materials & Study Library',
    badge: 'Free Forever',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
    price: 'Free',
    cadence: 'K0 forever',
    description:
      'Everything you need to stay ahead in your courses — no subscription, no credit card, no expiry.',
    features: [
      'Full course catalog & structured modules',
      'Lecture slides (PDF & PPTX) and video lessons',
      'All 7 past paper & tutorial sheet categories',
      'Interactive quizzes & progress tracking',
      'Open textbooks from legal sources',
      'Saved books & personal study library',
    ],
    cta: 'Start Studying Free',
    href: '/sign-up',
    highlighted: false,
    ctaClass:
      'border border-border bg-card text-foreground hover:bg-muted',
  },
  {
    name: 'Individual Tutoring',
    badge: 'Most Popular',
    badgeClass: 'bg-primary text-primary-foreground',
    price: 'From K150',
    cadence: 'per course (by workload)',
    description:
      '1-on-1 tutoring per course by workload: Standard K150, Heavy K200, Very heavy K250. Unset courses: K150 to K250, confirmed before you book.',
    features: [
      'Everything in Materials (Free)',
      'Standard K150 · Heavy K200 · Very heavy K250',
      'Each tutoring session lasts up to 2 hours',
      'Online, Physical, or Hybrid — same price',
      'Workload level set by admins only',
      'Exact price shown & saved when you request',
      'No payment collected online yet',
    ],
    cta: 'Browse Tutors',
    href: '/student/tutors',
    highlighted: true,
    ctaClass:
      'bg-primary text-primary-foreground hover:bg-primary-hover shadow-sm',
  },
  {
    name: 'Group Tutoring',
    badge: '2+ Students',
    badgeClass:
      'bg-muted text-foreground border border-border',
    price: 'From K100',
    cadence: 'per student per course',
    description:
      'Study with 2 or more classmates on the same course — Online, Physical, or Hybrid at the same price.',
    features: [
      'Everything in Materials (Free)',
      '2 or more students per group',
      'Each tutoring session lasts up to 2 hours',
      'From K100 per student per course',
      'Online, Physical, or Hybrid — same price',
      'Mobile money coming soon',
    ],
    cta: 'Find a Group Tutor',
    href: '/student/tutors',
    highlighted: false,
    ctaClass:
      'border border-border bg-card text-foreground hover:bg-muted',
  },
];

const modalities = [
  {
    name: 'Online Tutoring',
    icon: Monitor,
    description:
      'Learn from anywhere via live video and screen sharing at the same price as Physical and Hybrid.',
    pros: [
      'Nationwide access to verified tutors',
      'Same price as Physical & Hybrid',
      'Flexible scheduling',
      'Interactive screen sharing for worked examples',
    ],
  },
  {
    name: 'Physical Tutoring',
    icon: MapPin,
    description:
      'Face-to-face sessions at your campus or local library at the same price as Online and Hybrid.',
    pros: [
      'Hands-on whiteboard problem solving',
      'Same price as Online & Hybrid',
      'Matched to tutors on your campus',
      'Ideal for maths, science & lab courses',
    ],
  },
  {
    name: 'Hybrid Tutoring',
    icon: Users,
    description:
      'Combine in-person sessions with online support at the same price as Online and Physical.',
    pros: [
      'Strong exam-prep consistency',
      'Same price as Online & Physical',
      'Regular progress reviews',
      'Built for midterms & finals',
    ],
  },
];

const paymentMethods = [
  'Airtel Money (coming soon)',
  'MTN Mobile Money (coming soon)',
  'Zamtel Kwacha (coming soon)',
];

const faqData = [
  {
    question: 'Are study materials really 100% free?',
    answer:
      'Yes. Every course module, lecture slide deck (PDF/PPTX), video lesson, past paper, tutorial sheet, quiz, and announcement on A+ Mentality is free forever. We never lock past papers behind a monthly paywall.',
  },
  {
    question: 'What is paid on A+ Mentality?',
    answer:
      'Only live tutoring sessions are paid — 1-on-1 online tutoring, face-to-face campus tutoring, hybrid coaching, and group sessions. You only pay when you choose to book a session.',
  },
  {
    question: 'Why do tutor rates vary between K100 and K300 per hour?',
    answer:
      'Tutors set rates based on course level, complexity, and teaching experience. You will always see the exact hourly rate on a tutor’s profile before confirming any booking — no hidden fees or surprise charges.',
  },
  {
    question: 'How do I pay for a tutoring session?',
    answer:
      'We accept MTN Mobile Money, Airtel Money, Zamtel Kwacha, and debit/credit cards. After selecting a tutor and time slot, you’ll receive a secure payment link to confirm your session.',
  },
  {
    question: 'What if I need to cancel or reschedule?',
    answer:
      'Cancel or reschedule at least 24 hours before your scheduled session for a full refund. For emergencies within 24 hours, reach out to our support team.',
  },
  {
    question: 'Can I also earn money as a tutor?',
    answer:
      'Yes! High-performing students and graduates can apply directly through our Tutor Application portal. Once verified by your university admin or platform owner, you can set your own courses, schedule, and rates.',
  },
];

function AccordionItem({
  question,
  answer,
  isOpen,
  onToggle,
}: {
  question: string;
  answer: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden transition-colors">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-muted/60 transition-colors cursor-pointer"
        aria-expanded={isOpen}
      >
        <span className="text-sm sm:text-base font-semibold text-foreground pr-4">
          {question}
        </span>
        {isOpen ? (
          <ChevronUp className="w-5 h-5 text-muted-foreground shrink-0" />
        ) : (
          <ChevronDown className="w-5 h-5 text-muted-foreground shrink-0" />
        )}
      </button>
      <div
        className={`overflow-hidden transition-all duration-300 ${
          isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <div className="px-6 pb-5 text-sm text-muted-foreground leading-relaxed">
          {answer}
        </div>
      </div>
    </div>
  );
}

function CellValue({ value }: { value: boolean | string }) {
  if (value === true) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 whitespace-nowrap">
        <Check className="w-3.5 h-3.5" />
        Included
      </span>
    );
  }
  if (value === false) {
    return (
      <span
        className="inline-flex items-center justify-center text-muted-foreground/60"
        aria-label="Not included"
      >
        <Minus className="w-4 h-4" />
      </span>
    );
  }
  return (
    <span className="text-xs sm:text-sm font-medium text-foreground whitespace-nowrap">
      {value}
    </span>
  );
}

export default function PricingClient({ isSignedIn = false }: { isSignedIn?: boolean }) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      {/* ===== STICKY TOP NAVBAR ===== */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo />

          <nav className="hidden items-center gap-7 text-sm font-medium md:flex" aria-label="Primary">
            {NAV_LINKS.map((link) => {
              const active = link.href === '/pricing';
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={
                    active
                      ? 'text-primary font-semibold'
                      : 'text-muted-foreground hover:text-foreground transition-colors'
                  }
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle isSignedIn={isSignedIn} className="hidden sm:inline-flex" />
            {isSignedIn ? (
              <Link
                href="/student"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
              >
                Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="hidden sm:inline-flex items-center rounded-full px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  href="/sign-up"
                  className="inline-flex items-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
                >
                  Get Started
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-foreground hover:bg-muted md:hidden"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown */}
        {mobileMenuOpen && (
          <div className="border-t border-border bg-card px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1 text-sm font-medium" aria-label="Mobile">
              {NAV_LINKS.map((link) => {
                const active = link.href === '/pricing';
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={
                      active
                        ? 'rounded-lg bg-primary/10 px-3 py-2.5 text-primary font-semibold'
                        : 'rounded-lg px-3 py-2.5 text-foreground hover:bg-muted'
                    }
                  >
                    {link.label}
                  </Link>
                );
              })}
              <div className="my-1 border-t border-border" />
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="text-xs text-muted-foreground">Theme</span>
                <ThemeToggle isSignedIn={isSignedIn} />
              </div>
              {!isSignedIn && (
                <Link
                  href="/sign-in"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-foreground hover:bg-muted"
                >
                  Sign in
                </Link>
              )}
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* ===== HERO SECTION ===== */}
        <section className="px-4 pt-14 pb-12 sm:pt-20 sm:pb-16 text-center">
          <div className="mx-auto max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50 px-3.5 py-1 text-xs sm:text-sm font-semibold text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400">
              <BookOpen className="w-4 h-4" />
              All Study Materials Are Free Forever
            </div>
            <h1 className="mt-5 text-3xl sm:text-5xl font-bold tracking-tight text-foreground leading-tight text-balance">
              Study for Free. Pay Only When You Need a Tutor.
            </h1>
            <p className="mt-4 mx-auto max-w-2xl text-base sm:text-lg text-muted-foreground leading-relaxed">
              No monthly subscriptions and no locked past papers. Access every course, slide deck, video, and quiz at <span className="font-semibold text-foreground">K0</span> — and pay per session only if you book live tutoring.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/sign-up"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover"
              >
                Create Free Account
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#comparison"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-border bg-card px-7 py-3 text-sm font-semibold text-foreground transition hover:bg-muted"
              >
                See Free vs. Paid
              </a>
            </div>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-primary" />
                No hidden fees
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-primary" />
                Full refund 24h before session
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-primary" />
                MTN MoMo, Airtel Money &amp; Card
              </span>
            </div>
          </div>
        </section>

        {/* ===== 3-CARD PRICING GRID ===== */}
        <section className="px-4 pb-16 sm:pb-20">
          <div className="mx-auto max-w-6xl">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {plans.map((plan) => (
                <div
                  key={plan.name}
                  className={`flex flex-col rounded-2xl border bg-card p-6 sm:p-8 shadow-xs transition hover:shadow-md ${
                    plan.highlighted
                      ? 'border-primary ring-1 ring-primary/20'
                      : 'border-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-foreground">{plan.name}</h2>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${plan.badgeClass}`}
                    >
                      {plan.badge}
                    </span>
                  </div>

                  <div className="mt-5 flex items-baseline gap-2">
                    <span className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
                      {plan.price}
                    </span>
                    <span className="text-sm text-muted-foreground">{plan.cadence}</span>
                  </div>

                  <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                    {plan.description}
                  </p>

                  <ul className="mt-6 flex-1 space-y-3 border-t border-border pt-6">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-foreground">
                        <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href={plan.href}
                    className={`mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${plan.ctaClass}`}
                  >
                    {plan.cta}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===== WHAT'S FREE VS. WHAT'S PAID MATRIX ===== */}
        <section id="comparison" className="scroll-mt-20 px-4 pb-16 sm:pb-20">
          <div className="mx-auto max-w-5xl">
            <div className="text-center mb-10">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Full Breakdown
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                What&apos;s Free vs. What&apos;s Paid
              </h2>
              <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-xl mx-auto">
                Total clarity before you sign up. Everything you need to self-study is free — you only pay for live human tutoring.
              </p>
            </div>

            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Feature
                      </th>
                      <th className="px-5 py-4 text-center text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        Free (K0)
                      </th>
                      <th className="px-5 py-4 text-center text-xs font-semibold uppercase tracking-wider text-primary">
                        Paid Tutoring
                      </th>
                    </tr>
                  </thead>
                  {comparisonGroups.map((group) => (
                    <tbody key={group.title}>
                      <tr className="border-b border-border bg-muted/30">
                        <td
                          colSpan={3}
                          className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-foreground"
                        >
                          {group.title}
                        </td>
                      </tr>
                      {group.rows.map((row) => (
                        <tr
                          key={row.feature}
                          className="border-b border-border last:border-b-0 hover:bg-muted/20 transition-colors"
                        >
                          <td className="px-5 py-3.5">
                            <p className="text-sm font-medium text-foreground">
                              {row.feature}
                            </p>
                            {row.note && (
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {row.note}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-center">
                            <CellValue value={row.free} />
                          </td>
                          <td className="px-5 py-3.5 text-center">
                            <CellValue value={row.paid} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  ))}
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ===== TUTORING MODALITIES ===== */}
        <section className="px-4 pb-16 sm:pb-20">
          <div className="mx-auto max-w-6xl">
            <div className="text-center mb-10">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Flexible Sessions
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Three Ways to Learn With a Tutor
              </h2>
              <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-xl mx-auto">
                Pick the format that matches your schedule, campus, and learning style.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {modalities.map((modality) => {
                const Icon = modality.icon;
                return (
                  <div
                    key={modality.name}
                    className="rounded-2xl border border-border bg-card p-6 shadow-xs transition hover:border-primary/40 hover:shadow-sm"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-foreground mb-4">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-foreground">
                      {modality.name}
                    </h3>
                    <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                      {modality.description}
                    </p>
                    <ul className="mt-4 space-y-2.5">
                      {modality.pros.map((pro) => (
                        <li
                          key={pro}
                          className="flex items-start gap-2.5 text-sm text-foreground"
                        >
                          <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                          <span>{pro}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ===== PAYMENT METHODS STRIP ===== */}
        <section className="px-4 pb-16 sm:pb-20">
          <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-card p-6 sm:p-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground">
                Local &amp; Convenient Payment Options
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Pay securely for tutoring sessions in Zambian Kwacha (ZMW) — no international card needed.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {paymentMethods.map((method) => (
                <span
                  key={method}
                  className="inline-flex items-center rounded-lg border border-border bg-muted/60 px-3 py-1.5 text-xs font-medium text-foreground whitespace-nowrap"
                >
                  {method}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ===== FAQ SECTION ===== */}
        <section className="px-4 pb-16 sm:pb-20">
          <div className="mx-auto max-w-3xl">
            <div className="text-center mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Frequently Asked Questions
              </h2>
              <p className="mt-2 text-sm sm:text-base text-muted-foreground">
                Everything you need to know about free access and paid tutoring.
              </p>
            </div>

            <div className="space-y-3">
              {faqData.map((faq, index) => (
                <AccordionItem
                  key={faq.question}
                  question={faq.question}
                  answer={faq.answer}
                  isOpen={openFaqIndex === index}
                  onToggle={() =>
                    setOpenFaqIndex(openFaqIndex === index ? null : index)
                  }
                />
              ))}
            </div>
          </div>
        </section>

        {/* ===== FINAL CTA SECTION ===== */}
        <section className="px-4 pb-20">
          <div className="mx-auto max-w-4xl">
            <div className="rounded-2xl border border-border bg-card p-8 sm:p-12 text-center shadow-xs">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Start Learning Free Today
              </h2>
              <p className="mx-auto mt-3 max-w-lg text-sm sm:text-base text-muted-foreground">
                Join students across Zambian universities accessing free courses, slides, videos, and past papers — and book a verified tutor whenever you want extra support.
              </p>
              <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href="/sign-up"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-primary px-8 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
                >
                  Create Free Account
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/apply-as-tutor"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-border bg-card px-8 py-3 text-sm font-semibold text-foreground transition hover:bg-muted"
                >
                  Become a Paid Tutor
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <AppFooter />
    </div>
  );
}
