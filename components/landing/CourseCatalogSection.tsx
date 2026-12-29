'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, FileText, PlayCircle, FileCheck2 } from 'lucide-react';
import type { CourseJourneyCourse } from '@/components/course-journey-section';

interface CourseCatalogSectionProps {
  courses: CourseJourneyCourse[];
}

const PAGE_SIZE = 3;

export function CourseCatalogSection({ courses }: CourseCatalogSectionProps) {
  const programmes = useMemo(() => {
    const names = Array.from(
      new Set(
        courses
          .map((c) => c.programmeName || c.category)
          .filter((name): name is string => Boolean(name && name.trim())),
      ),
    ).sort((a, b) => a.localeCompare(b));
    return ['All', ...names];
  }, [courses]);

  const [activeProgramme, setActiveProgramme] = useState<string>('All');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  const filtered = useMemo(() => {
    if (activeProgramme === 'All') return courses;
    return courses.filter(
      (c) => (c.programmeName || c.category) === activeProgramme,
    );
  }, [courses, activeProgramme]);

  const visibleCourses = filtered.slice(0, visibleCount);
  const hasMore = visibleCourses.length < filtered.length;

  function handleSelectProgramme(name: string) {
    setActiveProgramme(name);
    setVisibleCount(PAGE_SIZE);
  }

  return (
    <section
      id="courses"
      className="bg-muted/70 border-y border-border py-12 sm:py-16 scroll-mt-14"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Explore courses
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-muted-foreground max-w-xl">
              Published courses from our catalogue, ready to open as soon as you sign in.
            </p>
          </div>
          <Link
            href="/courses"
            className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-primary hover:underline underline-offset-4 shrink-0"
          >
            Browse full catalogue
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Programme tabs */}
        {programmes.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter courses by programme"
            className="mt-6 flex items-center gap-2 overflow-x-auto pb-2"
          >
            {programmes.map((name) => {
              const selected = activeProgramme === name;
              return (
                <button
                  key={name}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => handleSelectProgramme(name)}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected
                      ? 'bg-slate-900 text-white dark:bg-primary dark:text-primary-foreground'
                      : 'bg-card text-foreground border border-border hover:bg-background'
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        )}

        {/* Course grid: 3 per row on desktop */}
        {visibleCourses.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-card p-8 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-foreground">
              No published courses available yet.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Check back soon or explore available universities.
            </p>
            <Link
              href="/universities"
              className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition"
            >
              Explore universities
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCourses.map((course) => (
              <article
                key={course.id}
                className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs hover:shadow-md transition"
              >
                <div className="flex h-28 items-end justify-between bg-gradient-to-br from-[#0b2a6b] via-[#1342a1] to-[#2563eb] p-4 text-white">
                  <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs font-semibold backdrop-blur-xs">
                    {course.code}
                  </span>
                  {course.category && (
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-xs">
                      {course.category.trim()}
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  {course.programmeName && (
                    <p className="text-xs font-medium text-primary">
                      {course.programmeName}
                    </p>
                  )}
                  <h3 className="mt-1 text-base font-bold text-foreground leading-snug">
                    {course.title.trim()}
                  </h3>
                  {course.description && (
                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                      {course.description}
                    </p>
                  )}

                  <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-border/70 text-xs text-muted-foreground">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1" title="Videos">
                        <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        {course.counts?.videos ?? 0}
                      </span>
                      <span className="inline-flex items-center gap-1" title="Slides">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        {course.counts?.slides ?? 0}
                      </span>
                      <span className="inline-flex items-center gap-1" title="Past papers">
                        <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {course.counts?.pastPapers ?? 0}
                      </span>
                    </div>
                    <Link
                      href={course.href}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline underline-offset-4"
                    >
                      Open
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Show more */}
        {hasMore && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-6 py-2.5 text-sm font-semibold text-foreground hover:bg-background transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Show more ({filtered.length - visibleCourses.length} left)
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
