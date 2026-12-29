import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Heart,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import { Logo } from '@/components/Logo';

export const metadata: Metadata = {
  title: 'About Us',
  description:
    'Learn about A+ Mentality — our mission, principles, and the team building modern academic tools for university students in Zambia.',
  alternates: {
    canonical: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/about`,
  },
};

const PILLARS = [
  {
    icon: Target,
    title: 'Our Mission',
    description:
      'To give every university student in Zambia structured, reliable study tools that close the gap between lectures and exam readiness.',
  },
  {
    icon: GraduationCap,
    title: 'Our Vision',
    description:
      'To become Zambia’s most trusted digital academic companion — supporting learners with clear content, honest assessments, and verified mentorship.',
  },
  {
    icon: Heart,
    title: 'Student-First Craft',
    description:
      'Designed for real study realities: fast on mobile data, clear in both light and dark modes, and respectful of every student’s time.',
  },
  {
    icon: Users,
    title: 'Built by Zambians',
    description:
      'Connecting students, tutors, lecturers, and administrators in one focused ecosystem built around local higher education needs.',
  },
] as const;

const WHAT_WE_BUILD = [
  {
    icon: BookOpen,
    title: 'Organised Study Resources',
    description:
      'Video lessons, lecture slides, past exam papers, and curated open textbooks from legal sources — grouped cleanly by course.',
  },
  {
    icon: ClipboardCheck,
    title: 'Honest Practice Assessments',
    description:
      'Timed quizzes and revision tests with transparent marking, explanations after submission, and retake support where enabled.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Tutoring',
    description:
      'Transparent, server-calculated pricing (free materials, Group from K100, Individual K150–K250) with up to 2 hours per session.',
  },
] as const;

export default function AboutPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Slim sticky header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Home
          </Link>
        </div>
      </header>

      {/* Brand hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0b2a6b] via-[#1342a1] to-[#1d5bd6] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:48px_48px]"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-blue-100">
            About A+ Mentality
          </span>
          <h1 className="mt-4 max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl leading-[1.1]">
            Built to help Zambian students study with clarity and confidence.
          </h1>
          <p className="mt-4 max-w-2xl text-sm sm:text-base text-blue-100 leading-relaxed">
            A+ Mentality brings together course materials, video lessons, past papers, practice
            assessments, and approved tutors — designed for students at Zambian universities.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 space-y-14">
        {/* Story */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              Why we exist
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Replacing scattered group chats with structured learning.
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
            <p>
              Too many students spend hours searching messaging groups for incomplete notes,
              missing past papers, or unverified exam answers. A+ Mentality replaces that friction
              with one calm, dependable platform organised by university, programme, and course.
            </p>
            <p>
              We serve learners across Zambian higher education — including students at the
              University of Zambia, Copperbelt University, Mulungushi University, Kwame Nkrumah
              University, Chalimbana University, Cavendish University Zambia, Mukuba University,
              University of Lusaka, and Palabana University.
            </p>
          </div>
        </section>

        {/* Mission, Vision & Values */}
        <section>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {PILLARS.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-xs"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* What we build */}
        <section className="rounded-2xl border border-border bg-muted/40 p-6 sm:p-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              The platform
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
              What we build for students and educators
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {WHAT_WE_BUILD.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-2xl border border-border bg-card p-6 shadow-xs"
              >
                <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Team & Contact */}
        <section
          id="contact"
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              Behind the platform
            </p>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-foreground">
              Our Team
            </h2>
            <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
              A+ Mentality is developed and maintained by SmartCorp, a Zambian technology team
              focused on practical, reliable educational software. We build with input from
              students, tutors, and lecturers so every feature solves a real classroom or exam
              challenge.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xs lg:col-span-5">
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Get in Touch
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <a
                  href="mailto:kafiswegchimputu@gmail.com"
                  className="hover:text-primary transition break-all"
                >
                  kafiswegchimputu@gmail.com
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <a
                  href="https://wa.me/260772231300"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-primary transition"
                >
                  +260 772 231 300 (WhatsApp)
                </a>
              </li>
              <li className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span>Lusaka, Zambia</span>
              </li>
            </ul>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="rounded-2xl border border-primary/25 bg-primary/5 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Ready to start studying smarter?
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a free account or explore available courses across Zambian universities.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/sign-up"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-xs sm:text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition"
            >
              Join free
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/courses"
              className="inline-flex items-center rounded-full border border-border bg-card px-5 py-2.5 text-xs sm:text-sm font-semibold text-foreground hover:bg-muted transition"
            >
              Explore courses
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
