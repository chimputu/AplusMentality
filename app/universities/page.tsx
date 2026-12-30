import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FolderKanban,
  GraduationCap,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { Logo } from '@/components/Logo';
import { LANDING_SUBJECT_TABS } from '@/lib/landing-course-catalog';
import UniversitiesDirectory from './_components/universities-directory';
import { getUniversityLogoSrc } from './_components/university-logos';
import type { DirectoryUniversity } from './_components/types';

export const metadata: Metadata = {
  title: 'For Universities | A+ Mentality',
  description:
    'Learn how Zambian universities organize content, manage courses, assessments, and student support on A+ Mentality — plus explore the university directory and official links.',
};

export const dynamic = 'force-dynamic';

const institutionTypeLabels: Record<string, string> = {
  UNIVERSITY: 'University',
  POLYTECHNIC: 'Polytechnic',
  COLLEGE: 'College',
  INSTITUTE: 'Institute',
  MEDICAL_SCHOOL: 'Medical School',
  BUSINESS_SCHOOL: 'Business School',
  TECHNICAL_COLLEGE: 'Technical College',
  VOCATIONAL_SCHOOL: 'Vocational School',
};

const CONTENT_MANAGEMENT_STEPS = [
  {
    icon: FolderKanban,
    title: 'Programmes & Course Catalog',
    description:
      'Structure faculties, programmes, year levels, and semesters using each institution’s real course codes. Keep archived cohorts separate from active terms.',
  },
  {
    icon: BookOpen,
    title: 'Notes, Past Papers & Open Textbooks',
    description:
      'Publish lecture notes you have permission to share, past exam papers, and lecturer-approved OpenStax or Open Textbook Library links directly inside each course.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Staff Workspace',
    description:
      'Admins, lecturers, and tutors only access their own institution and assigned courses. Student submissions stay private to the student and authorized staff.',
  },
  {
    icon: ClipboardCheck,
    title: 'Assessments, Grading & Audit Logs',
    description:
      'Run native quizzes, structured assignments, and Google Form syncs with clear deadlines, retake history, MU-scale grading, and change logs for marks.',
  },
] as const;

const BENEFITS_BY_AUDIENCE = [
  {
    icon: Building2,
    title: 'For Institutions',
    points: [
      'Strict tenant isolation keeps each university’s staff, courses, and student records separated.',
      'Course resource coverage reports highlight which courses have approved materials and which are still empty.',
      'Consistent academic structure across departments, years, and semesters.',
      'Audit trails for mark edits, status changes, and content moderation.',
    ],
  },
  {
    icon: Users,
    title: 'For Lecturers & Tutors',
    points: [
      'Replace scattered PDFs across chat groups with one organized course workspace.',
      'Reuse question banks, set clear assessment windows, and track manual marking progress.',
      'Upload permissioned lecture notes or approve proposed open textbooks with one click.',
      'Host online or hybrid tutoring sessions (up to 2 hours per session) with clear scheduling.',
    ],
  },
  {
    icon: GraduationCap,
    title: 'For Students',
    points: [
      'Free access to organized course materials, past papers, and open textbooks.',
      'Mobile-first design built to stay fast on slower connections and smaller data bundles.',
      'Practice quizzes with instant feedback and clear pass/fail tracking once results are final.',
      'Optional tutoring available online, physical, or hybrid — group from K100, individual from K150.',
    ],
  },
] as const;

// Query the database directly (server component). Never fetch our own API
// via a hardcoded localhost URL — that silently returned [] outside local dev.
async function getUniversities(): Promise<DirectoryUniversity[]> {
  try {
    const rows = await prisma.university.findMany({
      where: { isActive: true, archivedAt: null },
      select: {
        id: true,
        name: true,
        shortName: true,
        type: true,
        universityKind: true,
        city: true,
        province: true,
        website: true,
        imageUrl: true,
        address: true,
        latitude: true,
        longitude: true,
      },
      orderBy: { name: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      shortName: row.shortName,
      type: row.type,
      kindLabel:
        row.universityKind ??
        (row.type === 'UNIVERSITY' ? 'University' : (institutionTypeLabels[row.type] ?? row.type)),
      city: row.city,
      province: row.province,
      websiteUrl: row.website
        ? row.website.startsWith('http')
          ? row.website
          : `https://${row.website}`
        : null,
      imageUrl: row.imageUrl,
      address: row.address,
      latitude: row.latitude,
      longitude: row.longitude,
    }));
  } catch (err) {
    console.error('[UniversitiesPage] Failed to fetch universities:', err);
    return [];
  }
}

export default async function UniversitiesPage() {
  const universities = await getUniversities();

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Slim sticky header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav aria-label="Page sections" className="hidden items-center gap-5 text-xs font-medium text-muted-foreground md:flex">
            <a href="#content-management" className="transition hover:text-foreground">
              Content Management
            </a>
            <a href="#courses-offered" className="transition hover:text-foreground">
              Courses
            </a>
            <a href="#benefits" className="transition hover:text-foreground">
              Benefits
            </a>
            <a href="#directory" className="transition hover:text-foreground">
              Universities
            </a>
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
            For Universities &amp; Academic Institutions
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
            One organized workspace for your university&apos;s courses, content, and students
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-blue-100 sm:text-lg">
            A+ Mentality gives Zambian universities a structured place to manage programmes,
            lecture notes, past papers, open textbooks, and assessments — with strict privacy
            between institutions and mobile-ready access for students.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#directory"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-blue-950 shadow-sm transition hover:bg-blue-50"
            >
              Browse Universities
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <Link
              href="/sign-up"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              Request Institution Access
            </Link>
          </div>
          <p className="mt-5 text-xs text-blue-100/90">
            Independent learning platform built for students and educators at Zambian universities.
            Listing an institution does not imply official endorsement or partnership.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 space-y-16 sm:space-y-20">
        {/* 1. How universities manage content */}
        <section id="content-management" className="scroll-mt-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Content Management
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              How universities manage their content
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Keep every faculty, course, and assessment structured from first upload to final
              grade without juggling scattered files and chat links.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CONTENT_MANAGEMENT_STEPS.map(({ icon: Icon, title, description }) => (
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

        {/* 2. Courses offered */}
        <section id="courses-offered" className="scroll-mt-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Academic Tracks
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Courses across core university programmes
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Institutions can publish modules across five core subject areas and add custom
                programmes anytime. Courses are matched to real university codes as they go live.
              </p>
            </div>
            <Link
              href="/#courses"
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              View course catalog
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {LANDING_SUBJECT_TABS.map((tab) => (
              <div
                key={tab.id}
                className="rounded-2xl border border-border bg-card p-5 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-foreground">{tab.label}</h3>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {tab.courses.length} topics
                  </span>
                </div>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {tab.courses.map((course) => (
                    <li
                      key={`${tab.id}-${course.title}`}
                      className="rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-foreground/90"
                    >
                      {course.title}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Benefits */}
        <section id="benefits" className="scroll-mt-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Benefits
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Built to help institutions, staff, and students thrive
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Clear permissions, free core learning materials, and practical workflows designed for
              day-to-day university life in Zambia.
            </p>
          </div>

          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {BENEFITS_BY_AUDIENCE.map(({ icon: Icon, title, points }) => (
              <div
                key={title}
                className="rounded-2xl border border-border bg-card p-6 shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">{title}</h3>
                </div>
                <ul className="mt-5 space-y-3">
                  {points.map((point) => (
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
            ))}
          </div>
        </section>

        {/* 4. Universities quick links + interactive directory & map */}
        <section id="directory" className="scroll-mt-20 space-y-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              University Directory
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Zambian universities &amp; official links
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Jump directly to each university&apos;s official website or explore campus locations
              on the interactive map below.
            </p>
          </div>

          {universities.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card py-14 text-center">
              <Building2 className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" aria-hidden="true" />
              <h3 className="text-xl font-semibold text-foreground">
                No universities available yet
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                We are currently onboarding institutions. Check back soon!
              </p>
            </div>
          ) : (
            <>
              {/* Quick-links grid */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {universities.map((uni) => {
                  const logoSrc = getUniversityLogoSrc(uni.name, uni.shortName);
                  return (
                    <div
                      key={`link-${uni.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 transition hover:border-primary/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-white p-1.5 shadow-xs">
                          {logoSrc ? (
                            <Image
                              src={logoSrc}
                              alt={`${uni.name} emblem`}
                              width={28}
                              height={28}
                              className="h-7 w-7 object-contain"
                            />
                          ) : (
                            <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {uni.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {[uni.shortName, uni.city].filter(Boolean).join(' · ') || uni.kindLabel}
                          </p>
                        </div>
                      </div>
                      {uni.websiteUrl ? (
                        <a
                          href={uni.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Visit ${uni.name} official website`}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted/60 px-3 py-1.5 text-xs font-semibold text-primary transition hover:border-primary/40 hover:bg-primary/10"
                        >
                          Visit
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                          No link
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Full searchable directory + interactive map */}
              <div className="pt-2">
                <UniversitiesDirectory universities={universities} />
              </div>
            </>
          )}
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
