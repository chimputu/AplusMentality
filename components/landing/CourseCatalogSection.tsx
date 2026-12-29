'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, CheckCircle2, FileText } from 'lucide-react';
import type { CourseJourneyCourse } from '@/components/course-journey-section';
import {
  LANDING_SUBJECT_TABS,
  deriveCatalogCourseLevel,
  formatDbCourseMeta,
  matchDbCourse,
  type MatchableDbCourse,
} from '@/lib/landing-course-catalog';
import { ScrollReveal, Tilt3DCard } from '@/components/landing/MotionPrimitives';

export interface LandingCourse extends CourseJourneyCourse {
  institutionName?: string | null;
}

export interface SampleResourceLink {
  label: string;
  href: string;
}

interface CourseCatalogSectionProps {
  courses: LandingCourse[];
  sampleResource?: SampleResourceLink | null;
}

const PAGE_SIZE = 3;

function getRealCoursePhoto(
  course: MatchableDbCourse,
  fallbackSrc: string,
  fallbackAlt: string,
): { src: string; alt: string } {
  const thumb = course.thumbnail?.trim() ?? '';
  if (thumb.startsWith('http://') || thumb.startsWith('https://') || thumb.startsWith('/')) {
    return { src: thumb, alt: `${course.title.trim()} course image` };
  }
  return { src: fallbackSrc, alt: fallbackAlt };
}

function getInstitutionLogo(name?: string | null): string | null {
  if (!name) return null;
  const n = name.toLowerCase();
  if (n.includes('zambia') && !n.includes('cavendish')) return '/universities/unza.png';
  if (n.includes('copperbelt')) return '/universities/cbu.png';
  if (n.includes('mulungushi')) return '/universities/mu.png';
  if (n.includes('kwame') || n.includes('nkrumah')) return '/universities/knu.png';
  if (n.includes('chalimbana')) return '/universities/chau.png';
  if (n.includes('cavendish')) return '/universities/cuz.svg';
  if (n.includes('mukuba')) return '/universities/muk.png';
  if (n.includes('lusaka') || n.includes('unilus')) return '/universities/unilus.png';
  if (n.includes('palabana')) return '/universities/palabana.png';
  return null;
}

export function CourseCatalogSection({
  courses,
  sampleResource = null,
}: CourseCatalogSectionProps) {
  const [activeTabId, setActiveTabId] = useState<string>(LANDING_SUBJECT_TABS[0].id);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  // Inline "Request a course" form state (spam-protected with honeypot + server rate limit)
  const [requestOpen, setRequestOpen] = useState(false);
  const [courseName, setCourseName] = useState('');
  const [university, setUniversity] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState(''); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [requestSent, setRequestSent] = useState(false);

  const activeTab = useMemo(
    () => LANDING_SUBJECT_TABS.find((t) => t.id === activeTabId) ?? LANDING_SUBJECT_TABS[0],
    [activeTabId],
  );

  const resolvedCards = useMemo(() => {
    return activeTab.courses.map((item) => ({
      item,
      dbCourse: matchDbCourse(item, courses),
    }));
  }, [activeTab, courses]);

  const visibleCards = resolvedCards.slice(0, visibleCount);
  const hasMore = visibleCards.length < resolvedCards.length;

  function openRequestFor(prefillName = '') {
    setCourseName(prefillName);
    setRequestError(null);
    setRequestSent(false);
    setRequestOpen(true);
  }

  async function handleSubmitCourseRequest(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setRequestError(null);
    try {
      const res = await fetch('/api/public/course-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseName, university, email, website }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setRequestError(json.error ?? 'Could not submit request right now.');
        return;
      }
      setRequestSent(true);
      setCourseName('');
      setUniversity('');
      setEmail('');
    } catch {
      setRequestError('Network error while submitting request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="courses"
      className="bg-muted/60 border-y border-border py-14 sm:py-20 scroll-mt-14"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Explore courses by subject
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-muted-foreground max-w-xl">
              Live courses link straight to study materials. Subjects not yet published can be requested.
            </p>
          </div>

          {sampleResource && (
            <Link
              href={sampleResource.href}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs sm:text-sm font-semibold text-primary hover:bg-background transition shrink-0"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Try a sample
            </Link>
          )}
        </div>

        {/* 5 Subject tabs */}
        <div
          role="tablist"
          aria-label="Filter courses by subject"
          className="mt-6 flex items-center gap-2 overflow-x-auto pb-2"
        >
          {LANDING_SUBJECT_TABS.map((tab) => {
            const selected = activeTab.id === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => {
                  setActiveTabId(tab.id);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  selected
                    ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground'
                    : 'bg-card text-foreground border border-border hover:bg-background'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 3 cards per row desktop, 1 column mobile */}
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCards.map(({ item, dbCourse }, idx) => {
            const revealDelay = Math.min((idx % 3) * 0.08, 0.24);
            if (dbCourse) {
              const photo = getRealCoursePhoto(dbCourse, item.photo, item.photoAlt);
              const meta = formatDbCourseMeta(dbCourse);
              const uniLogo = getInstitutionLogo(dbCourse.institutionName);
              return (
                <ScrollReveal
                  key={`${activeTab.id}-${item.title}`}
                  delay={revealDelay}
                  className="h-full"
                >
                  <Tilt3DCard maxTilt={7} className="h-full">
                    <Link
                      href={dbCourse.href}
                      className="group flex h-full flex-col rounded-2xl border border-border bg-card p-2.5 shadow-xs hover:shadow-xl hover:border-primary/35 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-muted">
                        <Image
                          src={photo.src}
                          alt={photo.alt}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                        <span className="absolute top-2.5 left-2.5 inline-flex items-center rounded-md bg-slate-950/80 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-white backdrop-blur-xs shadow-xs">
                          {dbCourse.code}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col px-2.5 pt-3.5 pb-2">
                        {dbCourse.institutionName && (
                          <div className="flex items-center gap-2">
                            {uniLogo && (
                              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-white p-0.5 shadow-2xs">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={uniLogo}
                                  alt=""
                                  aria-hidden="true"
                                  width={24}
                                  height={24}
                                  className="h-full w-full object-contain"
                                />
                              </span>
                            )}
                            <span className="truncate text-xs font-medium text-muted-foreground">
                              {dbCourse.institutionName}
                            </span>
                          </div>
                        )}

                        <h3 className="mt-2.5 text-[15px] font-bold text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                          {dbCourse.title.trim()}
                        </h3>

                        {meta && (
                          <p className="mt-1.5 text-xs text-muted-foreground">
                            {meta}
                          </p>
                        )}

                        <div className="mt-auto pt-3.5">
                          <span className="inline-flex items-center rounded-md bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            Free materials
                          </span>
                        </div>
                      </div>
                    </Link>
                  </Tilt3DCard>
                </ScrollReveal>
              );
            }

            // Course not yet in database: show only publicly verified university & code,
            // plus typical Year/Semester encoded in the course code (never invent resource counts).
            const comingSoonLogo = getInstitutionLogo(item.institutionName);
            const comingSoonLevel = deriveCatalogCourseLevel(item.suggestedCode);
            return (
              <ScrollReveal
                key={`${activeTab.id}-${item.title}`}
                delay={revealDelay}
                className="h-full"
              >
                <Tilt3DCard maxTilt={7} className="h-full">
                  <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-2.5 shadow-xs hover:shadow-xl hover:border-primary/25 transition">
                    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-muted">
                      <Image
                        src={item.photo}
                        alt={item.photoAlt}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
                        className="object-cover opacity-95"
                      />
                      {item.suggestedCode && (
                        <span className="absolute top-2.5 left-2.5 inline-flex items-center rounded-md bg-slate-950/80 px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-white backdrop-blur-xs shadow-xs">
                          {item.suggestedCode}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col px-2.5 pt-3.5 pb-2">
                      {item.institutionName && (
                        <div className="flex items-center gap-2">
                          {comingSoonLogo && (
                            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-white p-0.5 shadow-2xs">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={comingSoonLogo}
                                alt=""
                                aria-hidden="true"
                                width={24}
                                height={24}
                                className="h-full w-full object-contain"
                              />
                            </span>
                          )}
                          <span className="truncate text-xs font-medium text-muted-foreground">
                            {item.institutionName}
                          </span>
                        </div>
                      )}
                      <h3 className="mt-2.5 text-[15px] font-bold text-foreground leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                      {comingSoonLevel && (
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          {comingSoonLevel}
                        </p>
                      )}
                      <div className="mt-auto flex flex-wrap items-center gap-2 pt-3.5">
                        <span className="inline-flex w-fit items-center rounded-md bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                          Coming soon
                        </span>
                        <button
                          type="button"
                          onClick={() => openRequestFor(item.title)}
                          className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          Request this course
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </Tilt3DCard>
              </ScrollReveal>
            );
          })}
        </div>

        {/* Show more / Show less */}
        {(hasMore || visibleCount > PAGE_SIZE) && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {hasMore && (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="inline-flex min-h-10 items-center rounded-full border border-border bg-card px-6 py-2 text-sm font-semibold text-foreground hover:bg-background transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Show more
              </button>
            )}
            {visibleCount > PAGE_SIZE && (
              <button
                type="button"
                onClick={() => setVisibleCount(PAGE_SIZE)}
                className="inline-flex min-h-10 items-center rounded-full border border-border bg-transparent px-6 py-2 text-sm font-semibold text-muted-foreground hover:bg-card hover:text-foreground transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Show less
              </button>
            )}
          </div>
        )}

        {/* One-line course request prompt under the cards */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground">
          <span>Can&apos;t find your course?</span>
          <button
            type="button"
            onClick={() => openRequestFor('')}
            className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-foreground hover:bg-background transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Request it
          </button>
        </div>

        {/* Inline request form (no pop-up modal) */}
        {requestOpen && (
          <div className="mx-auto mt-5 max-w-xl rounded-2xl border border-border bg-card p-5 shadow-xs">
            {requestSent ? (
              <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Thanks! Your course request has been recorded for our team.
              </div>
            ) : (
              <form onSubmit={handleSubmitCourseRequest} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Request a course</h3>
                  <button
                    type="button"
                    onClick={() => setRequestOpen(false)}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Close
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="cr-name" className="block text-xs text-muted-foreground mb-1">
                      Course name *
                    </label>
                    <input
                      id="cr-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={160}
                      value={courseName}
                      onChange={(e) => setCourseName(e.target.value)}
                      placeholder="e.g. Organic Chemistry"
                      className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                    />
                  </div>
                  <div>
                    <label htmlFor="cr-uni" className="block text-xs text-muted-foreground mb-1">
                      University (optional)
                    </label>
                    <input
                      id="cr-uni"
                      type="text"
                      maxLength={120}
                      value={university}
                      onChange={(e) => setUniversity(e.target.value)}
                      placeholder="e.g. UNZA, CBU, MU"
                      className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="cr-email" className="block text-xs text-muted-foreground mb-1">
                    Email for updates (optional)
                  </label>
                  <input
                    id="cr-email"
                    type="email"
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
                  />
                </div>
                {/* Honeypot anti-spam field */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="cr-website">Website</label>
                  <input
                    id="cr-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>
                {requestError && <p className="text-xs text-destructive">{requestError}</p>}
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-9 items-center rounded-full bg-primary px-5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition disabled:opacity-50"
                >
                  {submitting ? 'Sending...' : 'Send request'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
