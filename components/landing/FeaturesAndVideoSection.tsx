'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Play,
  TrendingUp,
} from 'lucide-react';
import { useWindowOrigin, youtubeSrcWithOrigin } from '@/lib/youtube-embed';

const YOUTUBE_VIDEO_ID = 'g6BtbIiJ_rc';
const YOUTUBE_EMBED_BASE = `https://www.youtube.com/embed/${YOUTUBE_VIDEO_ID}?start=6&rel=0&modestbranding=1&playsinline=1&autoplay=1`;
const YOUTUBE_THUMBNAIL = `https://i.ytimg.com/vi/${YOUTUBE_VIDEO_ID}/hqdefault.jpg`;

function LazyYouTubeEmbed({ embedOrigin }: { embedOrigin: string }) {
  const [loaded, setLoaded] = useState(false);

  if (loaded) {
    return (
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-xl bg-black border border-border">
        <iframe
          className="absolute inset-0 w-full h-full"
          src={youtubeSrcWithOrigin(YOUTUBE_EMBED_BASE, embedOrigin)}
          title="A+ Student Mentality - Best Study Motivation"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setLoaded(true)}
      aria-label="Play video: A+ Student Mentality - Best Study Motivation"
      className="group relative block w-full aspect-video rounded-2xl overflow-hidden shadow-xl bg-gradient-to-br from-[#070b14] via-[#0f1f3d] to-[#070b14] border border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center opacity-85 transition-transform duration-300 motion-reduce:transition-none group-hover:scale-105 group-hover:opacity-100"
        style={{ backgroundImage: `url(${YOUTUBE_THUMBNAIL})` }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/10 transition-colors group-hover:bg-black/20 flex flex-col items-center justify-center gap-3 p-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform duration-200 motion-reduce:transition-none group-hover:scale-110">
          <Play className="h-7 w-7 translate-x-0.5 fill-current" aria-hidden="true" />
        </span>
        <span className="rounded-full bg-black/65 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
          Watch video · A+ Student Mentality
        </span>
      </div>
    </button>
  );
}

export function FeaturesAndVideoSection() {
  const embedOrigin = useWindowOrigin();
  const reduceMotion = useReducedMotion();

  const floatA = reduceMotion
    ? undefined
    : { y: [0, -6, 0], transition: { duration: 4.5, repeat: Infinity, ease: 'easeInOut' as const } };
  const floatB = reduceMotion
    ? undefined
    : { y: [0, 6, 0], transition: { duration: 5.2, repeat: Infinity, ease: 'easeInOut' as const } };

  return (
    <section className="bg-background py-14 sm:py-20">
      <div className="mx-auto max-w-7xl space-y-20 px-4 sm:px-6 lg:px-8">
        {/* Row 1: Past Papers (text left, visual right) */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Past papers &amp; notes
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Prepare with organised past papers
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-prose">
              Find past exam papers, lecture slides, tutorial sheets, and open textbooks grouped
              by course and year so you spend your time revising instead of searching group chats.
            </p>
            <Link
              href="/courses"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary hover:underline underline-offset-4"
            >
              Browse study materials
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Visual: structured archive preview */}
          <div className="rounded-2xl border border-border bg-muted/60 p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">
              Example course archive
            </p>
            <div className="space-y-2.5">
              {[
                { label: 'Lecture Slides', tag: 'By week' },
                { label: 'Past Exam Papers', tag: 'Tests & finals' },
                { label: 'Tutorial Sheets & Labs', tag: 'Practice sets' },
                { label: 'Open Textbooks', tag: 'Legal & free' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 shadow-xs"
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium text-foreground">
                    <CheckCircle2 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                    {item.label}
                  </span>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {item.tag}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Row 2: Practice Assessments with floating progress cards (visual left, text right) */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="order-2 lg:order-1 relative rounded-2xl border border-border bg-muted/60 p-6 sm:p-8 min-h-[260px] flex flex-col justify-center gap-4 overflow-hidden">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Preview · Assessment progress
            </p>
            <motion.div
              animate={floatA}
              className="w-full max-w-sm rounded-xl border border-border bg-card p-4 shadow-md"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  Topic review quiz
                </span>
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Pass mark 50%
                </span>
              </div>
              <div className="mt-3 h-2 w-full rounded-full bg-muted overflow-hidden">
                <div className="h-full w-3/4 rounded-full bg-primary" />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Instant feedback on objective questions and clear review banners when you need another attempt.
              </p>
            </motion.div>

            <motion.div
              animate={floatB}
              className="w-full max-w-sm self-end rounded-xl border border-border bg-card p-4 shadow-md"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
                Track attempts &amp; retakes
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Keep your history across attempts and see which topics to revise before exams.
              </p>
            </motion.div>
          </div>

          <div className="order-1 lg:order-2 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Practice assessments
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Test yourself before exam day
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-prose">
              Work through timed quizzes, tests, and revision questions with clear marking,
              explanations after submission, and unlimited retakes where enabled so you can build
              confidence step by step.
            </p>
            <Link
              href="/sign-up"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary hover:underline underline-offset-4"
            >
              Start practising free
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Row 3: Tutors + existing YouTube video (text left, video right) */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              Tutors &amp; guidance
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Get extra help from tutors when you need it
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-prose">
              Study independently with free course materials, or connect with verified tutors for
              focused revision sessions on challenging topics.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/sign-up"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition"
              >
                Create free account
              </Link>
              <Link
                href="#become-a-tutor"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-5 py-2 text-sm font-semibold text-foreground hover:bg-muted transition"
              >
                Become a tutor
              </Link>
            </div>
          </div>

          <LazyYouTubeEmbed embedOrigin={embedOrigin} />
        </div>
      </div>
    </section>
  );
}
