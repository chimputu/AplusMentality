'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { GraduationCap } from 'lucide-react';

export interface FeaturedTutorCard {
  id: string;
  fullName: string;
  bio: string | null;
  institutionName: string | null;
  avatarUrl?: string | null;
}

const ROTATE_INTERVAL_MS = 5000;

function getTutorPresentation(tutor: FeaturedTutorCard): {
  displayName: string;
  avatarSrc: string | null;
} {
  const lower = tutor.fullName.trim().toLowerCase();
  if (lower.includes('chimputu')) {
    return {
      displayName: 'Chimputu Kafiswe Jr',
      avatarSrc: tutor.avatarUrl ?? '/photos/tutor-portrait.jpg',
    };
  }
  if (lower.includes('ilunza') || lower.includes('kelvin')) {
    return {
      displayName: 'Ilunza Mwanza',
      avatarSrc: tutor.avatarUrl ?? '/photos/tutor-ilunza.jpg',
    };
  }
  return {
    displayName: tutor.fullName,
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
  const { displayName, avatarSrc } = getTutorPresentation(activeTutor);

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
          <div className="relative min-h-[168px]">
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
                  className="flex flex-col items-center text-center rounded-2xl border border-border bg-card p-6 sm:p-7 shadow-xs hover:shadow-md transition"
                >
                  {avatarSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarSrc}
                      alt={displayName}
                      width={72}
                      height={72}
                      className="h-[72px] w-[72px] rounded-full object-cover object-center ring-2 ring-primary/15"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="inline-flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-2xl font-bold ring-2 ring-primary/15"
                    >
                      {displayName.trim().slice(0, 1).toUpperCase() || (
                        <GraduationCap className="h-7 w-7" />
                      )}
                    </span>
                  )}

                  <h3 className="mt-4 text-lg font-bold text-foreground">
                    {displayName}
                  </h3>
                  {activeTutor.institutionName && (
                    <p className="mt-0.5 text-xs font-medium text-primary">
                      {activeTutor.institutionName}
                    </p>
                  )}
                  {activeTutor.bio && (
                    <p className="mt-2.5 text-sm text-muted-foreground max-w-md line-clamp-3">
                      {activeTutor.bio}
                    </p>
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
