import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BadgeCheck,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  HeartHandshake,
  Layers,
  ShieldCheck,
  Star,
  Target,
  Users,
  Wallet,
} from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { Logo } from '@/components/Logo';
import { getUniversityLogoSrc } from '@/app/universities/_components/university-logos';

export const metadata: Metadata = {
  title: 'For Tutors',
  description:
    'Discover the benefits of tutoring on A+ Mentality, the qualities we look for, how verification and ratings work, and how the platform helps students succeed.',
};

export const dynamic = 'force-dynamic';

const TUTOR_BENEFITS = [
  {
    icon: CalendarClock,
    title: 'Flexible Schedule & Delivery',
    description:
      'Choose Online, Physical, or Hybrid sessions that fit your academic calendar. Focused sessions last up to 2 hours — structured, practical, and sustainable.',
  },
  {
    icon: Wallet,
    title: 'Clear, Course-Based Pricing',
    description:
      'Group tutoring (2+ students) starts from K100 per student per course. Individual tutoring is K150 (Standard), K200 (Heavy), or K250 (Very heavy) — locked before booking.',
  },
  {
    icon: Layers,
    title: 'Built-In Teaching Workspace',
    description:
      'Replace scattered PDFs and chat threads with one organized course hub: permissioned notes, past papers, practice quizzes, flashcards, and assessment tracking.',
  },
  {
    icon: BadgeCheck,
    title: 'Verified Academic Profile',
    description:
      'Earn a verified tutor badge tied to your university and approved courses so learners immediately see your real qualifications and areas of focus.',
  },
] as const;

const TUTOR_QUALITIES = [
  {
    icon: Target,
    title: 'Subject Mastery',
    description:
      'Strong academic performance and deep understanding of the specific university courses you apply to teach.',
  },
  {
    icon: BookOpen,
    title: 'Clarity & Patience',
    description:
      'Ability to break tough formulas, code, essays, and past paper problems into simple, step-by-step explanations.',
  },
  {
    icon: ClipboardCheck,
    title: 'Preparedness & Reliability',
    description:
      'Showing up on time with structured revision notes, relevant examples, and clear learning objectives for every session.',
  },
  {
    icon: HeartHandshake,
    title: 'Academic Integrity',
    description:
      'Helping students understand concepts and pass on their own merit — never completing graded assignments or exams for them.',
  },
] as const;

const TRUST_PILLARS = [
  {
    icon: ShieldCheck,
    title: '1. Manual Qualification Review',
    description:
      'Every tutor application is reviewed before listing. We verify university affiliation, academic background, and specific courses requested before granting teaching access.',
  },
  {
    icon: Star,
    title: '2. Honest, Verified Ratings Only',
    description:
      'We never invent star ratings, fake testimonials, or inflated learner counts. Ratings and written reviews appear only as verified students complete real sessions.',
  },
  {
    icon: Award,
    title: '3. Transparent Pass-Record Focus',
    description:
      'Progress is measured through real outcomes: MU-scale quiz grading (50% pass mark), retake history, topic mastery breakdowns, and revision video follow-ups.',
  },
] as const;

const STUDENT_IMPACT_POINTS = [
  'Free access to organized lecture notes, past exam papers, and open textbooks.',
  'Instant quiz feedback highlighting missed topics and matching revision videos.',
  'Spaced-repetition (SM-2) flashcards to retain formulas and definitions before exams.',
  'Affordable, optional tutoring online, physical, or hybrid — up to 2 hours per session.',
  'Mobile-first experience built to stay fast on slower connections and smaller data bundles.',
] as const;

const SYSTEM_IMPACT_POINTS = [
  'Course resource coverage reports show which modules have approved materials and which need support.',
  'Strict tenant isolation keeps each university’s courses, staff, and student records separated.',
  'Role-based permissions for Admins, Lecturers, Tutors, and Students across every course.',
  'Audit logs for mark edits, released-result changes, and automated malware scanning for uploaded papers.',
  'Encourages independent exam readiness while reducing repeated ad-hoc tutoring confusion.',
] as const;

interface ApprovedTutorItem {
  id: string;
  fullName: string;
  bio: string | null;
  yearsExperience: number;
  institutionName: string | null;
  avatarSrc: string | null;
  courses: string[];
}

function getPortraitFallback(fullName: string, avatarUrl: string | null): string | null {
  if (avatarUrl) return avatarUrl;
  const lower = fullName.trim().toLowerCase();
  if (lower.includes('chimputu')) return '/photos/tutor-portrait.jpg';
  if (lower.includes('ilunza') || lower.includes('kelvin')) return '/photos/tutor-ilunza.jpg';
  return null;
}

async function getApprovedTutors(): Promise<ApprovedTutorItem[]> {
  try {
    const rows = await prisma.tutor.findMany({
      where: { isActive: true, isVerified: true },
      orderBy: [{ yearsExperience: 'desc' }, { createdAt: 'desc' }],
      take: 6,
      select: {
        id: true,
        fullName: true,
        bio: true,
        yearsExperience: true,
        avatarUrl: true,
        institution: { select: { name: true } },
        specialties: {
          select: { course: { select: { code: true, title: true } } },
        },
        primaryCourses: {
          select: { code: true, title: true },
        },
      },
    });

    return rows.map((row) => {
      const courseSet = new Set<string>();
      for (const spec of row.specialties) {
        courseSet.add(spec.course.code || spec.course.title);
      }
      for (const c of row.primaryCourses) {
        courseSet.add(c.code || c.title);
      }
      return {
        id: row.id,
        fullName: row.fullName,
        bio: row.bio,
        yearsExperience: row.yearsExperience,
        institutionName: row.institution?.name ?? null,
        avatarSrc: getPortraitFallback(row.fullName, row.avatarUrl),
        courses: Array.from(courseSet).slice(0, 5),
      };
    });
  } catch (err) {
    console.error('[ForTutorsPage] Failed to load verified tutors:', err);
    return [];
  }
}

export default async function ForTutorsPage() {
  const tutors = await getApprovedTutors();

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Slim sticky header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav
            aria-label="Page sections"
            className="hidden items-center gap-5 text-xs font-medium text-muted-foreground md:flex"
          >
            <a href="#benefits" className="transition hover:text-foreground">
              Benefits
            </a>
            <a href="#qualities" className="transition hover:text-foreground">
              Qualities
            </a>
            <a href="#ratings" className="transition hover:text-foreground">
              Verification &amp; Ratings
            </a>
            <a href="#impact" className="transition hover:text-foreground">
              Platform Impact
            </a>
            {tutors.length > 0 && (
              <a href="#tutors" className="transition hover:text-foreground">
                Verified Tutors
              </a>
            )}
          </nav>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:bg-muted"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </Link>
        </div>
      </header>

      {/* Hero banner */}
      <section className="bg-gradient-to-br from-[#0b2a6b] via-[#1342a1] to-[#1d5bd6] text-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-blue-50">
            For Tutors &amp; Academic Mentors
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
            Teach what you know. Help students pass with real confidence.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-blue-100 sm:text-lg">
            A+ Mentality equips qualified university tutors with structured courses, past papers,
            practice quizzes, and transparent pricing — so every learner sees verified expertise
            and real academic progress.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/apply-as-tutor"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-blue-950 shadow-sm transition hover:bg-blue-50"
            >
              Apply as a Tutor
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href="#benefits"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              See Benefits &amp; Qualities
            </a>
          </div>
          <p className="mt-5 text-xs text-blue-100/90">
            Every session lasts up to 2 hours · Online, Physical, or Hybrid · Mobile money coming soon.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl space-y-16 px-4 py-12 sm:space-y-20 sm:px-6 sm:py-16 lg:px-8">
        {/* 1. Benefits for Tutors */}
        <section id="benefits" className="scroll-mt-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Tutor Benefits
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Built to support serious educators
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Focus on explaining concepts clearly while A+ Mentality handles the course structure,
              revision resources, and transparent session pricing.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TUTOR_BENEFITS.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-xs transition hover:border-primary/40"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Qualities We Look For */}
        <section id="qualities" className="scroll-mt-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Standards &amp; Qualities
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              What makes a great A+ Mentality tutor
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Learners trust us because we hold every tutor to clear academic and ethical
              standards before approving them to teach.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TUTOR_QUALITIES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-xs"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-foreground">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Verification, Ratings & Pass-Record Transparency */}
        <section id="ratings" className="scroll-mt-20">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-xs sm:p-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Verification, Ratings &amp; Pass Record
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Real proof — never fabricated reviews
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Students deserve honesty when choosing a tutor. Here is how A+ Mentality earns
                learner trust without inventing ratings or statistics.
              </p>
            </div>

            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              {TRUST_PILLARS.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-border bg-background/70 p-5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. How the Web App Helps Students & the System at Large */}
        <section id="impact" className="scroll-mt-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Platform Impact
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              How A+ Mentality helps students and the wider system
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Good tutoring works best inside a strong learning system where notes, practice,
              feedback, and accountability all reinforce each other.
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">How it helps students</h3>
              </div>
              <ul className="mt-5 space-y-3">
                {STUDENT_IMPACT_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">
                  How it strengthens the academic system
                </h3>
              </div>
              <ul className="mt-5 space-y-3">
                {SYSTEM_IMPACT_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 5. Approved & Verified Tutors from Database */}
        {tutors.length > 0 && (
          <section id="tutors" className="scroll-mt-20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Approved Tutors
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  Meet our verified tutors
                </h2>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  Only approved, active tutors appear here — showing their real university and
                  assigned courses.
                </p>
              </div>
              <Link
                href="/student/find-tutor"
                className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                Browse full directory
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {tutors.map((tutor) => {
                const logoSrc = tutor.institutionName
                  ? getUniversityLogoSrc(tutor.institutionName)
                  : null;
                return (
                  <article
                    key={tutor.id}
                    className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-xs"
                  >
                    <div className="flex items-center gap-3.5">
                      {tutor.avatarSrc ? (
                        <Image
                          src={tutor.avatarSrc}
                          alt={tutor.fullName}
                          width={56}
                          height={56}
                          className="h-14 w-14 shrink-0 rounded-full border border-border object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
                          <Users className="h-6 w-6" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="truncate text-base font-semibold text-foreground">
                            {tutor.fullName}
                          </h3>
                          <BadgeCheck
                            className="h-4 w-4 shrink-0 text-primary"
                            aria-label="Verified tutor"
                          />
                        </div>
                        {tutor.institutionName && (
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            {logoSrc && (
                              <Image
                                src={logoSrc}
                                alt=""
                                width={16}
                                height={16}
                                className="h-4 w-4 shrink-0 rounded-xs bg-white object-contain p-0.5"
                              />
                            )}
                            <span className="truncate">{tutor.institutionName}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {tutor.bio?.trim() ||
                        'Approved tutor supporting university students with structured revision, past papers, and exam preparation.'}
                    </p>

                    {tutor.courses.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {tutor.courses.map((course) => (
                          <span
                            key={`${tutor.id}-${course}`}
                            className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-foreground/90"
                          >
                            {course}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-auto pt-4 flex items-center justify-between text-xs text-muted-foreground border-t border-border/70">
                      <span>
                        {tutor.yearsExperience > 0
                          ? `${tutor.yearsExperience} yr${tutor.yearsExperience === 1 ? '' : 's'} experience`
                          : 'Verified tutor'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
                        Ratings appear after verified sessions
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* 6. Final CTA */}
        <section className="rounded-3xl bg-gradient-to-br from-[#0b2a6b] via-[#1342a1] to-[#1d5bd6] p-8 text-center text-white sm:p-12">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Ready to help students achieve their A+?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-blue-100 sm:text-base">
            Submit your application with your university, courses, and availability. Our team
            reviews every tutor before listing them in the directory.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/apply-as-tutor"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-blue-950 shadow-sm transition hover:bg-blue-50"
            >
              Start Your Application
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/universities"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              Explore Universities
            </Link>
          </div>
        </section>
      </main>

      {/* Compact footer */}
      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <p>&copy; {new Date().getFullYear()} A+ Mentality. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/" className="hover:text-foreground">
              Home
            </Link>
            <Link href="/universities" className="hover:text-foreground">
              Universities
            </Link>
            <Link href="/about" className="hover:text-foreground">
              About
            </Link>
            <Link href="/privacy-policy" className="hover:text-foreground">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-foreground">
              Terms of Service
            </Link>
            <Link href="/refund-policy" className="hover:text-foreground">
              Refund Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
