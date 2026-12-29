'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BookOpen, GraduationCap } from 'lucide-react';

export interface FeaturedTutorCard {
  id: string;
  fullName: string;
  bio: string | null;
  institutionName: string | null;
  avatarUrl?: string | null;
  courses?: string[];
}

const ROTATE_INTERVAL_MS = 5000;

function getTutorPresentation(tutor: FeaturedTutorCard): {
  displayName: string;
  institutionLabel: string;
  roleBio: string;
  avatarSrc: string | null;
} {
  const lower = tutor.fullName.trim().toLowerCase();
  if (lower.includes('chimputu')) {
    return {
      displayName: 'Chimputu Kafiswe Jr',
      institutionLabel: 'Mulungushi University',
      roleBio:
        tutor.bio?.trim() ||
        'Supports students with structured revision, practice assessments, and exam preparation.',
      avatarSrc: tutor.avatarUrl ?? '/photos/tutor-portrait.jpg',
    };
  }
  if (lower.includes('ilunza') || lower.includes('kelvin')) {
    return {
      displayName: 'Ilunza Mwanza',
      institutionLabel: 'Mulungushi University',
      roleBio:
        tutor.bio?.trim() ||
        'Helps university students master core coursework, past papers, and problem-solving sessions.',
      avatarSrc: tutor.avatarUrl ?? '/photos/tutor-ilunza.jpg',
    };
  }
  return {
    displayName: tutor.fullName,
    institutionLabel: tutor.institutionName?.trim() || 'Mulungushi University',
    roleBio:
      tutor.bio?.trim() ||
      'Approved tutor supporting students with focused revision and exam prep.',
    avatarSrc: tutor.avatarUrl ?? null,
  };
}

export function MeetOurTutorsCarousel({ tutors }: { tutors: FeaturedTutorCard[] }) {
  const visibleTutors = tutors.slice(0, 3);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (visibleTutors.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % visibleTutors.length);
    }, ROTATE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [visibleTutors.length, isPaused]);

  if (visibleTutors.length === 0) return null;

  const safeIndex = activeIndex % visibleTutors.length;
  const activeTutor = visibleTutors[safeIndex];
  const { displayName, institutionLabel, roleBio, avatarSrc } =
    getTutorPresentation(activeTutor);
  const offeredCourses = (activeTutor.courses ?? []).slice(0, 4);

  return (
    <section
      aria-labelledby="meet-our-tutors-heading"
      className="bg-background py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto">
          <h2
            id="meet-our-tutors-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground"
          >
            Meet our tutors
          </h2>
          <p className="mt-2 text-sm sm:text-base text-muted-foreground">
            Approved tutors ready to support your revision.
          </p>
        </div>

        <div
          className="mt-8 mx-auto max-w-lg"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={() => setIsPaused(false)}
        >
          <div className="relative min-h-[240px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTutor.id}
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: 'easeOut' }}
              >
                <Link
                  href={`/student/tutors/${activeTutor.id}`}
                  className="flex flex-col items-center text-center rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-xs hover:shadow-md hover:border-primary/30 transition"
                >
                  {avatarSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarSrc}
                      alt={displayName}
                      width={76}
                      height={76}
                      className="h-[76px] w-[76px] rounded-full object-cover object-center ring-2 ring-primary/20"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="inline-flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-2xl font-bold ring-2 ring-primary/20"
                    >
                      {displayName.trim().slice(0, 1).toUpperCase() || (
                        <GraduationCap className="h-7 w-7" />
                      )}
                    </span>
                  )}

                  <h3 className="mt-4 text-lg font-bold text-foreground">
                    {displayName}
                  </h3>

                  {/* University badge */}
                  <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-xs font-medium text-foreground">
                    {institutionLabel.toLowerCase().includes('mulungushi') && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src="/universities/mu.png"
                        alt=""
                        aria-hidden="true"
                        width={16}
                        height={16}
                        className="h-4 w-4 rounded-xs bg-white object-contain"
                      />
                    )}
                    <span>{institutionLabel}</span>
                  </div>

                  {/* What they do */}
                  <p className="mt-3 text-sm text-muted-foreground max-w-md line-clamp-3 leading-relaxed">
                    {roleBio}
                  </p>

                  {/* Real courses offered from DB */}
                  {offeredCourses.length > 0 && (
                    <div className="mt-4 w-full border-t border-border pt-3.5">
                      <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        Courses offered
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                        {offeredCourses.map((courseLabel) => (
                          <span
                            key={courseLabel}
                            className="rounded-md bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary"
                          >
                            {courseLabel}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </Link>
              </motion.div>
            </AnimatePresence>
          </div>

          {visibleTutors.length > 1 && (
            <div
              role="tablist"
              aria-label="Choose a tutor to view"
              className="mt-5 flex items-center justify-center gap-2"
            >
              {visibleTutors.map((tutor, index) => {
                const isActive = index === safeIndex;
                const labelName = getTutorPresentation(tutor).displayName;
                return (
                  <button
                    key={tutor.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Show tutor ${index + 1}: ${labelName}`}
                    onClick={() => setActiveIndex(index)}
                    className={`h-2.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                      isActive
                        ? 'w-7 bg-primary'
                        : 'w-2.5 bg-muted-foreground/30 hover:bg-muted-foreground/55'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
