import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Brain, CalendarClock, HeartHandshake, MessageCircle, ShieldAlert } from 'lucide-react';
import { Logo } from '@/components/Logo';

export const metadata: Metadata = {
  title: 'Student Mental Health & Wellbeing',
  description: 'Practical wellbeing guidance, exam stress management, and support tips for university students in Zambia.',
  alternates: {
    canonical: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/mental-health`,
  },
};

const GUIDES = [
  {
    icon: Brain,
    title: 'Managing exam stress & pressure',
    points: [
      'Break large syllabi into small daily goals instead of cramming the night before an exam.',
      'Use short focused study blocks (for example, 45 minutes studying followed by a 10-minute break).',
      'Focus on past papers and practice questions one topic at a time to replace uncertainty with clarity.',
    ],
  },
  {
    icon: CalendarClock,
    title: 'Preventing burnout & keeping balance',
    points: [
      'Protect sleep, hydration, and regular meals — tired brains retain far less during revision.',
      'Step away from screens and notes for light exercise, a walk, or quiet rest each day.',
      'Remember that one tough test or carried course does not define your worth or your future.',
    ],
  },
  {
    icon: HeartHandshake,
    title: 'Reaching out early',
    points: [
      'Speak with your university’s Dean of Students office or campus counselling unit when pressure feels heavy.',
      'Stay connected with trusted friends, family, or study partners instead of isolating yourself.',
      'Ask lecturers or tutors for academic clarity early before missed topics pile up.',
    ],
  },
  {
    icon: MessageCircle,
    title: 'Supporting a classmate',
    points: [
      'Listen without judgment and let friends know they are not alone during exam season.',
      'Encourage them to speak with a qualified counsellor, doctor, or trusted campus mentor.',
      'Check in again after stressful deadlines or difficult results.',
    ],
  },
] as const;

export default function MentalHealthPage() {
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
            <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
            Student Wellbeing
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            Student Mental Health &amp; Wellbeing
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-blue-100 leading-relaxed">
            Strong academic performance starts with taking care of your mind. Here are practical
            habits and support reminders built for university life in Zambia.
          </p>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs sm:text-sm leading-relaxed text-foreground">
            <strong className="font-semibold">Important notice:</strong> A+ Mentality provides
            general wellbeing information, not medical or clinical counselling. If you or someone you
            know is in immediate distress or crisis, please contact your campus health clinic, a
            local hospital, a trusted family member, or emergency services right away.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {GUIDES.map(({ icon: Icon, title, points }) => (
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

        <div className="mt-10 rounded-2xl border border-border bg-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Looking for study support to ease the load?
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Organised notes, past papers, and approved tutors can make revision calmer and more manageable.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/courses"
              className="rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition"
            >
              Explore courses
            </Link>
            <Link
              href="/career-guidance"
              className="rounded-full border border-border bg-background px-5 py-2 text-xs font-semibold text-foreground hover:bg-muted transition"
            >
              Career guidance →
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
