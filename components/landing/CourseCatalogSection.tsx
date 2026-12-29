'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { CourseJourneyCourse } from '@/components/course-journey-section';

export interface LandingCourse extends CourseJourneyCourse {
  institutionName?: string | null;
}

interface CourseCatalogSectionProps {
  courses: LandingCourse[];
}

const PAGE_SIZE = 3;

function getCoursePhoto(course: LandingCourse): { src: string; alt: string } {
  const thumb = course.thumbnail?.trim() ?? '';
  if (thumb.startsWith('http://') || thumb.startsWith('https://') || thumb.startsWith('/')) {
    return {
      src: thumb,
      alt: `${course.title.trim()} course image`,
    };
  }
  const haystack = `${course.code} ${course.title} ${course.category ?? ''}`.toLowerCase();
  if (
    haystack.includes('ict') ||
    haystack.includes('computer') ||
    haystack.includes('cyber') ||
    haystack.includes('hacking') ||
    haystack.includes('software') ||
    haystack.includes('data')
  ) {
    return {
      src: '/photos/course-computing.jpg',
      alt: 'Student working on code on a laptop computer',
    };
  }
  return {
    src: '/photos/course-science.jpg',
    alt: 'University student studying on a laptop during a lesson',
  };
}

function formatSemester(period: string | null | undefined): string | null {
  const trimmed = period?.trim();
  if (!trimmed) return null;
  if (/semester|term|trimester|block|quarter/i.test(trimmed)) return trimmed;
  return `Semester ${trimmed}`;
}

function formatCourseMeta(course: LandingCourse): string {
  const parts: string[] = [];
  const prog = course.programmeShortName?.trim() || course.programmeName?.trim();
  if (prog) parts.push(prog);
  const yearVal = course.yearNumber ?? course.year;
  if (typeof yearVal === 'number' && yearVal > 0) {
    parts.push(`Year ${yearVal}`);
  }
  const semester = formatSemester(course.period);
  if (semester) parts.push(semester);
  return parts.join(' · ');
}

export function CourseCatalogSection({ courses }: CourseCatalogSectionProps) {
  const programmes = useMemo(() => {
    const names = Array.from(
      new Set(
        courses
          .map((c) => c.programmeName?.trim())
          .filter((name): name is string => Boolean(name)),
      ),
    ).sort((a, b) => a.localeCompare(b));
    return ['All', ...names];
  }, [courses]);

  const years = useMemo(() => {
    const list = Array.from(
      new Set(
        courses
          .map((c) => c.yearNumber ?? c.year)
          .filter((y): y is number => typeof y === 'number' && y > 0),
      ),
    ).sort((a, b) => a - b);
    return list;
  }, [courses]);

  const semesters = useMemo(() => {
    const list = Array.from(
      new Set(
        courses
          .map((c) => formatSemester(c.period))
          .filter((s): s is string => Boolean(s)),
      ),
    ).sort((a, b) => a.localeCompare(b));
    return list;
  }, [courses]);

  const [activeProgramme, setActiveProgramme] = useState<string>('All');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedSemester, setSelectedSemester] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  const filtered = useMemo(() => {
    return courses.filter((c) => {
      if (activeProgramme !== 'All' && c.programmeName?.trim() !== activeProgramme) {
        return false;
      }
      const yearVal = c.yearNumber ?? c.year;
      if (selectedYear !== 'ALL' && String(yearVal ?? '') !== selectedYear) {
        return false;
      }
      const sem = formatSemester(c.period);
      if (selectedSemester !== 'ALL' && (sem ?? '') !== selectedSemester) {
        return false;
      }
      return true;
    });
  }, [courses, activeProgramme, selectedYear, selectedSemester]);

  const visibleCourses = filtered.slice(0, visibleCount);
  const hasMore = visibleCourses.length < filtered.length;

  function resetPagination() {
    setVisibleCount(PAGE_SIZE);
  }

  return (
    <section
      id="courses"
      className="bg-muted/70 border-y border-border py-12 sm:py-16 scroll-mt-14"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Explore courses
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-muted-foreground max-w-xl">
              Published courses from our database, grouped by programme, year, and semester.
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

        {/* Filters: rounded programme tabs + Year & Semester selects */}
        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Filter courses by programme"
            className="flex items-center gap-2 overflow-x-auto pb-1"
          >
            {programmes.map((name) => {
              const selected = activeProgramme === name;
              return (
                <button
                  key={name}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveProgramme(name);
                    resetPagination();
                  }}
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

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="sr-only" htmlFor="course-filter-year">
              Filter by year
            </label>
            <select
              id="course-filter-year"
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(e.target.value);
                resetPagination();
              }}
              className="h-9 rounded-full border border-border bg-card px-3.5 text-xs sm:text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="ALL">All years</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  Year {y}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="course-filter-semester">
              Filter by semester
            </label>
            <select
              id="course-filter-semester"
              value={selectedSemester}
              onChange={(e) => {
                setSelectedSemester(e.target.value);
                resetPagination();
              }}
              className="h-9 rounded-full border border-border bg-card px-3.5 text-xs sm:text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
            >
              <option value="ALL">All semesters</option>
              {semesters.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Course grid: 1 column mobile, 2 sm, 3 per row on desktop */}
        {visibleCourses.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border bg-card p-8 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-foreground">
              No courses match these filters.
            </p>
            {(activeProgramme !== 'All' || selectedYear !== 'ALL' || selectedSemester !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setActiveProgramme('All');
                  setSelectedYear('ALL');
                  setSelectedSemester('ALL');
                  resetPagination();
                }}
                className="mt-3 inline-flex min-h-9 items-center rounded-full border border-border bg-background px-4 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCourses.map((course) => {
              const photo = getCoursePhoto(course);
              const meta = formatCourseMeta(course);
              return (
                <Link
                  key={course.id}
                  href={course.href}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
                      className="object-cover transition-transform duration-300 motion-reduce:transition-none group-hover:scale-105"
                    />
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    {course.institutionName && (
                      <p className="text-xs font-medium text-muted-foreground">
                        {course.institutionName}
                      </p>
                    )}

                    <div className="mt-1.5 flex items-start gap-2">
                      <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                        {course.code}
                      </span>
                    </div>

                    <h3 className="mt-2 text-base font-bold text-foreground leading-snug group-hover:text-primary transition-colors">
                      {course.title.trim()}
                    </h3>

                    {meta && (
                      <p className="mt-auto pt-4 text-xs font-medium text-muted-foreground">
                        {meta}
                      </p>
                    )}
                  </div>
                </Link>
              );
            })}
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
