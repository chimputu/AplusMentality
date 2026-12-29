import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Briefcase, Compass, FileCheck2, GraduationCap, Users } from 'lucide-react';
import { Logo } from '@/components/Logo';

export const metadata: Metadata = {
  title: 'Career Guidance',
  description: 'Practical career guidance, CV preparation, internships, and graduate pathways for university students in Zambia.',
  alternates: {
    canonical: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/career-guidance`,
  },
};

const PILLARS = [
  {
    icon: Compass,
    title: 'Choosing your career path',
    points: [
      'Explore roles linked to your degree — from software engineering and data analysis to accounting, public health, and education.',
      'Build practical skills early by pairing core modules with real projects and revision exercises.',
      'Talk with senior students, lecturers, and alumni about day-to-day responsibilities in each field.',
    ],
  },
  {
    icon: FileCheck2,
    title: 'CVs, applications & interviews',
    points: [
      'Keep your CV concise (1–2 pages), leading with your degree, relevant modules, coursework projects, and measurable outcomes.',
      'Tailor every application to the employer’s job description rather than sending one generic file.',
      'Practise structured interview answers explaining the situation, your actions, and the result.',
    ],
  },
  {
    icon: Briefcase,
    title: 'Internships & industrial attachment',
    points: [
      'Start preparing one semester before your attachment window so you can apply to multiple organisations early.',
      'Keep a short weekly log of tools used, tasks completed, and lessons learned — employers value concrete evidence.',
      'Ask supervisors for feedback mid-way through your placement so you finish strong.',
    ],
  },
  {
    icon: Users,
    title: 'Professional conduct & networking',
    points: [
      'Communicate clearly and respectfully over email, WhatsApp, and in-person meetings.',
      'Maintain an up-to-date professional profile and share completed projects cleanly.',
      'Join student societies, coding clubs, or professional bodies relevant to your programme.',
    ],
  },
] as const;

export default function CareerGuidancePage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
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

      <section className="bg-gradient-to-br from-[#0b2a6b] via-[#1342a1] to-[#1d5bd6] text-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-blue-100">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
            Student Success
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            Career Guidance
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-blue-100 leading-relaxed">
            Practical steps to help university students in Zambia turn strong academic foundations
            into confident graduate careers, internships, and meaningful work.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {PILLARS.map(({ icon: Icon, title, points }) => (
            <section
              key={title}
              className="rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="text-lg font-semibold text-foreground">{title}</h2>
              </div>
              <ul className="mt-4 space-y-2.5">
                {points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-sm text-muted-foreground leading-relaxed">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-primary/25 bg-primary/5 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Want one-on-one academic or career guidance?
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Explore courses or reach out to our team for guidance on study planning and next steps.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/courses"
              className="rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition"
            >
              Browse courses
            </Link>
            <a
              href="mailto:kafiswegchimputu@gmail.com?subject=Career%20Guidance%20%E2%80%94%20A%2B%20Mentality"
              className="rounded-full border border-border bg-card px-5 py-2 text-xs font-semibold text-foreground hover:bg-muted transition"
            >
              Email our team
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
