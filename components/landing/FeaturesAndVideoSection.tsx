'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Loader2,
  Play,
  TrendingUp,
} from 'lucide-react';
import { useWindowOrigin, youtubeSrcWithOrigin } from '@/lib/youtube-embed';

const YOUTUBE_VIDEO_ID = 'g6BtbIiJ_rc';
const YOUTUBE_EMBED_BASE = `https://www.youtube-nocookie.com/embed/${YOUTUBE_VIDEO_ID}?start=8&rel=0&playsinline=1&autoplay=1`;
const YOUTUBE_THUMBNAIL = '/photos/video-preview.jpg';

const YOUTUBE_PRECONNECT_ORIGINS = [
  'https://www.youtube-nocookie.com',
  'https://www.youtube.com',
  'https://i.ytimg.com',
  'https://www.google.com',
];

let youtubeWarmed = false;

function warmYouTubeConnections() {
  if (youtubeWarmed || typeof document === 'undefined') return;
  youtubeWarmed = true;

  for (const href of YOUTUBE_PRECONNECT_ORIGINS) {
    if (document.querySelector(`link[rel="preconnect"][href="${href}"]`)) continue;
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = href;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  }

  if (!document.querySelector('link[rel="dns-prefetch"][href="https://googlevideo.com"]')) {
    const dns = document.createElement('link');
    dns.rel = 'dns-prefetch';
    dns.href = 'https://googlevideo.com';
    document.head.appendChild(dns);
  }
}

function LazyYouTubeEmbed({ embedOrigin }: { embedOrigin: string }) {
  const [activated, setActivated] = useState(false);
  const [iframeReady, setIframeReady] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const handleWarm = useCallback(() => {
    warmYouTubeConnections();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          warmYouTubeConnections();
          observer.disconnect();
        }
      },
      { rootMargin: '400px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      onPointerEnter={handleWarm}
      onTouchStart={handleWarm}
      className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-xl bg-black border border-border"
    >
      {/* Keep thumbnail visible until iframe finishes loading so there is never a blank black flash */}
      {!iframeReady && (
        <button
          type="button"
          onClick={() => {
            warmYouTubeConnections();
            setActivated(true);
          }}
          onFocus={handleWarm}
          disabled={activated}
          aria-label="Play video: A+ Student Mentality - Best Study Motivation"
          className="group absolute inset-0 z-10 block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait"
        >
          <Image
            src={YOUTUBE_THUMBNAIL}
            alt="A+ Mentality study motivation video preview"
            fill
            loading="eager"
            sizes="(max-width: 1024px) 100vw, 560px"
            className="object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-black/20 group-hover:bg-black/30 transition-colors flex flex-col items-center justify-center gap-3 p-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/95 text-primary-foreground shadow-xl ring-4 ring-white/25 transition-transform duration-200 group-hover:scale-105">
              {activated ? (
                <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-7 w-7 translate-x-0.5 fill-current" aria-hidden="true" />
              )}
            </span>
          </div>
        </button>
      )}

      {activated && (
        <iframe
          className="absolute inset-0 w-full h-full"
          src={youtubeSrcWithOrigin(YOUTUBE_EMBED_BASE, embedOrigin)}
          title="A+ Student Mentality - Best Study Motivation"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          onLoad={() => setIframeReady(true)}
        />
      )}
    </div>
  );
}

export function FeaturesAndVideoSection() {
  const embedOrigin = useWindowOrigin();

  return (
    <section className="bg-background py-14 sm:py-20">
      <div className="mx-auto max-w-7xl space-y-20 px-4 sm:px-6 lg:px-8">
        {/* Row 1: Past Papers (text left, photo right) */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Videos, past papers &amp; notes
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Prepare with videos, notes &amp; past papers
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-prose">
              Watch clear video lessons and find past exam papers, lecture slides, tutorial sheets,
              and open textbooks grouped by course and year so you spend your time revising instead
              of searching group chats.
            </p>
            <Link
              href="/courses"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary hover:underline underline-offset-4"
            >
              Browse study materials
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-muted shadow-md">
            <Image
              src="/photos/feature-past-papers.jpg"
              alt="Black female student writing notes in a notebook with open textbooks and a laptop in a library"
              fill
              loading="eager"
              sizes="(max-width: 1024px) 100vw, 560px"
              className="object-cover object-center"
            />
          </div>
        </div>

        {/* Row 2: Practice Assessments with photo + floating progress cards (visual left, text right) */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="order-2 lg:order-1 relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-muted shadow-md">
            <Image
              src="/photos/feature-assessments.jpg"
              alt="Black university students collaborating over a laptop with a tutor during exam preparation in a library"
              fill
              loading="eager"
              sizes="(max-width: 1024px) 100vw, 560px"
              className="object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/15 to-transparent"
            />

            {/* Crisp static UI preview cards */}
            <div className="absolute inset-x-4 bottom-4 flex flex-col gap-2.5 sm:inset-x-5 sm:bottom-5">
              <div className="w-full max-w-xs rounded-xl border border-border/80 bg-card/95 backdrop-blur-xs p-3.5 shadow-lg">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <ClipboardCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    Topic review quiz
                  </span>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Pass mark 50%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div className="h-full w-3/4 rounded-full bg-primary" />
                </div>
              </div>

              <div className="hidden sm:flex w-full max-w-xs self-end items-center gap-2 rounded-xl border border-border/80 bg-card/95 backdrop-blur-xs px-3.5 py-2.5 shadow-lg">
                <TrendingUp className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium text-foreground">
                  Track attempts &amp; topics to revise
                </span>
              </div>
            </div>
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
