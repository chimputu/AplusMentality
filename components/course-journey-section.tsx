'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  HelpCircle,
  Presentation,
  Video,
} from 'lucide-react';

export interface CourseJourneyCourseCounts {
  videos: number;
  slides: number;
  quizzes: number;
  pastPapers: number;
}

export interface CourseJourneyCourse {
  id: string;
  code: string;
  title: string;
  description: string | null;
  thumbnail: string | null;
  category: string | null;
  year: number | null;
  yearNumber: number | null;
  period: string | null;
  programmeName: string | null;
  programmeShortName: string | null;
  programmeCode: string | null;
  href: string;
  isFree: boolean;
  price?: number | null;
  isPaid?: boolean;
  counts?: CourseJourneyCourseCounts;
}

interface ProgrammeDefinition {
  key: string;
  name: string;
  label: string;
  years: number;
  periodType: 'SEMESTER' | 'YEAR';
  aliases: string[];
  category: string;
  helperCaption: string;
}

const PROGRAMMES: ProgrammeDefinition[] = [
  {
    key: 'natural-sciences',
    name: 'Bachelor of Natural Sciences',
    label: 'Bachelor of Natural Sciences',
    years: 1,
    periodType: 'SEMESTER',
    aliases: ['Bachelor of Natural Sciences', 'BSc Natural Sciences', 'Natural Sciences', 'BSc NS', 'BNS'],
    category: 'Natural Sciences',
    helperCaption: '1-Year Programme • Semester-Based Curriculum • Bachelor of Natural Sciences',
  },
  {
    key: 'computer-science',
    name: 'Computer Science (BSc)',
    label: 'Computer Science',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Computer Science (BSc)', 'BSc Computer Science', 'Computer Science', 'BSC-CS'],
    category: 'Computer Science',
    helperCaption: '4-Year Computing Curriculum • Computer Science (BSc)',
  },
  {
    key: 'law',
    name: 'Bachelor of Laws (LLB)',
    label: 'Bachelor of Laws',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Bachelor of Laws (LLB)', 'Bachelor of Laws', 'LLB', 'Law'],
    category: 'Law',
    helperCaption: '4-Year Law Curriculum • Bachelor of Laws (LLB)',
  },
  {
    key: 'civil-engineering',
    name: 'Civil Engineering (BEng)',
    label: 'Civil Engineering',
    years: 5,
    periodType: 'YEAR',
    aliases: ['Civil Engineering (BEng)', 'Civil Engineering', 'BEng Civil'],
    category: 'Engineering',
    helperCaption: '5-Year Engineering Curriculum • Civil Engineering (BEng)',
  },
  {
    key: 'nursing',
    name: 'Nursing (BSc)',
    label: 'Nursing',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Nursing (BSc)', 'Bachelor of Nursing', 'Nursing', 'BSc Nursing'],
    category: 'Health Sciences',
    helperCaption: '4-Year Health Sciences Curriculum • Nursing (BSc)',
  },
  {
    key: 'pharmacy',
    name: 'Pharmacy (BPharm)',
    label: 'Pharmacy',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Pharmacy (BPharm)', 'Bachelor of Pharmacy', 'Pharmacy', 'BPharm'],
    category: 'Health Sciences',
    helperCaption: '4-Year Health Sciences Curriculum • Pharmacy (BPharm)',
  },
  {
    key: 'business-administration',
    name: 'Business Administration (BBA)',
    label: 'Business Administration',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Business Administration (BBA)', 'Business Administration', 'BBA'],
    category: 'Business',
    helperCaption: '4-Year Business Curriculum • Business Administration (BBA)',
  },
  {
    key: 'education',
    name: 'Education (BEd)',
    label: 'Education',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Education (BEd)', 'Bachelor of Education', 'Education', 'BEd'],
    category: 'Education',
    helperCaption: '4-Year Education Curriculum • Education (BEd)',
  },
  {
    key: 'medicine',
    name: 'Medicine & Surgery (MBChB)',
    label: 'Medicine & Surgery',
    years: 6,
    periodType: 'YEAR',
    aliases: ['Medicine & Surgery (MBChB)', 'Medicine and Surgery', 'Medicine', 'MBChB'],
    category: 'Medical Sciences',
    helperCaption: '6-Year Clinical Curriculum • Medicine & Surgery (MBChB)',
  },
];

const NATURAL_SCIENCES_FALLBACK: CourseJourneyCourse[] = [
  {
    id: 'natural-sciences-bio111',
    code: 'BIO111',
    title: 'Bio-molecules and Cells',
    description: 'Cell biology, genetics, and molecular foundations.',
    thumbnail: '/photos/bio111.png',
    category: 'Natural Sciences',
    year: 1,
    yearNumber: 1,
    period: '1',
    programmeName: 'Bachelor of Natural Sciences',
    programmeShortName: 'BSc NS',
    programmeCode: null,
    href: '/explore',
    isFree: true,
  },
  {
    id: 'natural-sciences-che111',
    code: 'CHE111',
    title: 'Introductory Chemistry',
    description: 'Atomic structure, bonding, and stoichiometry.',
    thumbnail: '/photos/chem111.png',
    category: 'Natural Sciences',
    year: 1,
    yearNumber: 1,
    period: '1',
    programmeName: 'Bachelor of Natural Sciences',
    programmeShortName: 'BSc NS',
    programmeCode: null,
    href: '/explore',
    isFree: true,
  },
  {
    id: 'natural-sciences-phy101',
    code: 'PHY101',
    title: 'Fundamentals of Physics',
    description: 'Mechanics, thermodynamics, and waves.',
    thumbnail: '/photos/phy101.png',
    category: 'Natural Sciences',
    year: 1,
    yearNumber: 1,
    period: '1',
    programmeName: 'Bachelor of Natural Sciences',
    programmeShortName: 'BSc NS',
    programmeCode: null,
    href: '/explore',
    isFree: true,
  },
  {
    id: 'natural-sciences-msm111',
    code: 'MSM111',
    title: 'Mathematical Methods I',
    description: 'Limits, derivatives, and integrals.',
    thumbnail: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=400&h=200&fit=crop',
    category: 'Natural Sciences',
    year: 1,
    yearNumber: 1,
    period: '1',
    programmeName: 'Bachelor of Natural Sciences',
    programmeShortName: 'BSc NS',
    programmeCode: null,
    href: '/explore',
    isFree: true,
  },
  {
    id: 'natural-sciences-bio112',
    code: 'BIO112',
    title: 'Molecular Biology and Genetics',
    description: 'DNA replication, transcription, and inheritance.',
    thumbnail: '/photos/bio111.png',
    category: 'Natural Sciences',
    year: 1,
    yearNumber: 1,
    period: '2',
    programmeName: 'Bachelor of Natural Sciences',
    programmeShortName: 'BSc NS',
    programmeCode: null,
    href: '/explore',
    isFree: true,
  },
  {
    id: 'natural-sciences-che112',
    code: 'CHE112',
    title: 'Introductory Chemistry II',
    description: 'Organic chemistry, acids, and bases.',
    thumbnail: '/photos/chem111.png',
    category: 'Natural Sciences',
    year: 1,
    yearNumber: 1,
    period: '2',
    programmeName: 'Bachelor of Natural Sciences',
    programmeShortName: 'BSc NS',
    programmeCode: null,
    href: '/explore',
    isFree: true,
  },
  {
    id: 'natural-sciences-phy102',
    code: 'PHY102',
    title: 'Introductory Physics II',
    description: 'Electromagnetism, optics, and modern physics.',
    thumbnail: '/photos/phy101.png',
    category: 'Natural Sciences',
    year: 1,
    yearNumber: 1,
    period: '2',
    programmeName: 'Bachelor of Natural Sciences',
    programmeShortName: 'BSc NS',
    programmeCode: null,
    href: '/explore',
    isFree: true,
  },
  {
    id: 'natural-sciences-msm112',
    code: 'MSM112',
    title: 'Mathematical Methods II',
    description: 'Differential equations, vectors, and matrices.',
    thumbnail: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=400&h=200&fit=crop',
    category: 'Natural Sciences',
    year: 1,
    yearNumber: 1,
    period: '2',
    programmeName: 'Bachelor of Natural Sciences',
    programmeShortName: 'BSc NS',
    programmeCode: null,
    href: '/explore',
    isFree: true,
  },
];

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function courseMatchesProgramme(course: CourseJourneyCourse, programme: ProgrammeDefinition) {
  const identifiers = [course.programmeName, course.programmeShortName, course.programmeCode]
    .filter((value): value is string => Boolean(value))
    .map(normalize);

  return programme.aliases.some((alias) => {
    const normalizedAlias = normalize(alias);
    return identifiers.some(
      (identifier) =>
        identifier === normalizedAlias ||
        (normalizedAlias.length > 4 && identifier.includes(normalizedAlias)),
    );
  });
}

function getSemesterNumber(period: string | null) {
  if (!period) return null;
  const semesterMatch = period.match(/(?:semester|term|period)\s*(\d+)/i);
  if (semesterMatch) return Number(semesterMatch[1]);
  const number = Number.parseInt(period, 10);
  return Number.isNaN(number) ? null : number;
}

function HomeCourseCard({
  course,
  fallbackCategory,
}: {
  course: CourseJourneyCourse;
  fallbackCategory: string;
}) {
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const showImage = Boolean(course.thumbnail) && brokenSrc !== course.thumbnail;
  const handleImgRef = (el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth === 0 && course.thumbnail) {
      setBrokenSrc(course.thumbnail);
    }
  };
  const department = course.category || fallbackCategory;
  const showPaidPill =
    (typeof course.price === 'number' && course.price > 0) || course.isPaid === true;

  const counts = course.counts ?? { videos: 0, slides: 0, quizzes: 0, pastPapers: 0 };
  const materialChips = [
    {
      key: 'videos',
      Icon: Video,
      count: counts.videos,
      label: `${counts.videos} ${counts.videos === 1 ? 'Video' : 'Videos'}`,
      href: `${course.href}?tab=videos`,
    },
    {
      key: 'slides',
      Icon: Presentation,
      count: counts.slides,
      label: `${counts.slides} ${counts.slides === 1 ? 'Slide' : 'Slides'}`,
      href: `${course.href}?tab=slides`,
    },
    {
      key: 'quizzes',
      Icon: HelpCircle,
      count: counts.quizzes,
      label: `${counts.quizzes} ${counts.quizzes === 1 ? 'Quiz' : 'Quizzes'}`,
      href: `${course.href}?tab=quizzes`,
    },
    {
      key: 'past-papers',
      Icon: FileText,
      count: counts.pastPapers,
      label: `${counts.pastPapers} ${counts.pastPapers === 1 ? 'Past Paper' : 'Past Papers'}`,
      href: `${course.href}?tab=past-papers`,
    },
  ];

  return (
    <article className="group flex h-[380px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
      {/* Top Image Area — 60% Height */}
      <Link
        href={course.href}
        aria-label={course.title}
        className="relative h-[60%] w-full shrink-0 overflow-hidden bg-slate-100 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-inset"
      >
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- external course thumbnails
          <img
            ref={handleImgRef}
            src={course.thumbnail as string}
            alt={course.title}
            loading="lazy"
            onError={() => setBrokenSrc(course.thumbnail)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400"
            aria-hidden="true"
          >
            <BookOpen className="h-10 w-10" />
          </div>
        )}

        {/* Floating frosted corner pills */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-slate-900/75 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            {course.code}
          </span>
          {department ? (
            <span className="max-w-[60%] truncate rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-800 backdrop-blur-sm shadow-xs">
              {department}
            </span>
          ) : null}
        </div>
      </Link>

      {/* Bottom Text Area — 40% Height */}
      <div className="flex h-[40%] flex-col justify-between bg-white p-4">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <Link
              href={course.href}
              className="min-w-0 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm"
            >
              <h3 className="line-clamp-1 text-base font-semibold text-slate-900 transition-colors group-hover:text-blue-600">
                {course.title}
              </h3>
            </Link>
            {showPaidPill ? (
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                {typeof course.price === 'number' && course.price > 0
                  ? `K${course.price}`
                  : 'Paid'}
              </span>
            ) : null}
          </div>
          {course.description ? (
            <p className="mt-1 line-clamp-2 text-sm text-slate-500">
              {course.description}
            </p>
          ) : null}
        </div>

        {/* Bottom Row */}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto hide-scrollbar">
            {materialChips.map(({ key, Icon, count, label, href }) => (
              <Link
                key={key}
                href={href}
                onClick={(e) => e.stopPropagation()}
                title={label}
                aria-label={label}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-blue-50 hover:text-blue-600 cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {count}
              </Link>
            ))}
          </div>

          <Link
            href={course.href}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-blue-600 transition-colors group-hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm"
          >
            Explore
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function CourseJourneySection({
  courses = [],
}: {
  courses?: CourseJourneyCourse[];
}) {
  const [selectedProgrammeKey, setSelectedProgrammeKey] = useState('natural-sciences');
  const [selectedYear, setSelectedYear] = useState(1);
  const [selectedSemester, setSelectedSemester] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const programmeScrollerRef = useRef<HTMLDivElement>(null);
  const programme = PROGRAMMES.find(({ key }) => key === selectedProgrammeKey) ?? PROGRAMMES[0];
  const years = Array.from({ length: programme.years }, (_, index) => index + 1);
  const semesters = [1, 2];

  const visibleCourses = useMemo(() => {
    const matchingCourses = courses.filter((course) => courseMatchesProgramme(course, programme));
    const periodCourses = matchingCourses.filter((course) => {
      const courseYear = course.yearNumber ?? course.year;
      const courseSemester = getSemesterNumber(course.period);
      if (programme.periodType === 'SEMESTER') {
        return (courseYear === null || courseYear === 1) && courseSemester === selectedSemester;
      }
      // Courses without a recorded semester stay visible in both semesters.
      return courseYear === selectedYear && (courseSemester === null || courseSemester === selectedSemester);
    });

    const fallbackCourses = programme.key === 'natural-sciences'
      ? NATURAL_SCIENCES_FALLBACK.filter(
          (course) => getSemesterNumber(course.period) === selectedSemester,
        )
      : [];
    const existingCodes = new Set(periodCourses.map(({ code }) => code.toUpperCase()));

    return [...periodCourses, ...fallbackCourses.filter(({ code }) => !existingCodes.has(code.toUpperCase()))]
      .sort((a, b) => {
        const fallbackRank = (code: string) =>
          ['BIO111', 'CHE111', 'PHY101', 'MSM111', 'BIO112', 'CHE112', 'PHY102', 'MSM112'].indexOf(code);
        const aRank = fallbackRank(a.code);
        const bRank = fallbackRank(b.code);
        if (aRank !== -1 || bRank !== -1) {
          if (aRank === -1) return 1;
          if (bRank === -1) return -1;
          return aRank - bRank;
        }
        return a.code.localeCompare(b.code);
      });
  }, [courses, programme, selectedYear, selectedSemester]);

  const scrollProgrammes = (direction: -1 | 1) => {
    const scroller = programmeScrollerRef.current;
    if (!scroller) return;

    scroller.scrollBy({
      left: direction * Math.max(scroller.clientWidth * 0.75, 220),
      behavior: 'smooth',
    });
  };

  const selectClasses =
    'min-h-11 w-full cursor-pointer appearance-none rounded-none border border-control-border bg-input py-2 pl-4 pr-10 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <>
      <section aria-labelledby="course-journey-heading" className="bg-background py-12 sm:py-14">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div>
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                  COURSE JOURNEY
                </p>
                <h2
                  id="course-journey-heading"
                  className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-foreground"
                >
                  Explore Programmes
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-muted-foreground">
                  Choose your programme and year of study to browse your courses and study materials.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/courses"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  View all
                </Link>
                <button
                  type="button"
                  aria-label="Scroll programmes left"
                  onClick={() => scrollProgrammes(-1)}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-border dark:bg-card dark:text-muted-foreground dark:hover:bg-muted dark:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Scroll programmes right"
                  onClick={() => scrollProgrammes(1)}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-border dark:bg-card dark:text-muted-foreground dark:hover:bg-muted dark:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronRight className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="border-b border-border">
              <div
                ref={programmeScrollerRef}
                className="flex gap-6 overflow-x-auto whitespace-nowrap scroll-smooth hide-scrollbar"
                aria-label="Programmes"
              >
                {PROGRAMMES.map((item) => {
                  const active = item.key === selectedProgrammeKey;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        if (!active) {
                          setSelectedProgrammeKey(item.key);
                          setSelectedYear(1);
                          setSelectedSemester(1);
                          setShowAll(false);
                        }
                      }}
                      className={`-mb-px min-h-11 shrink-0 rounded-none border-b-2 px-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        active
                          ? 'border-primary font-semibold text-foreground'
                          : 'border-transparent font-medium text-muted-foreground hover:border-primary/40 hover:text-foreground'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mx-auto mb-6 mt-5 flex max-w-sm items-center justify-center gap-3">
            <div className="relative flex-1">
              <select
                aria-label="Year"
                value={selectedYear}
                onChange={(event) => {
                  setSelectedYear(Number(event.target.value));
                  setShowAll(false);
                }}
                className={selectClasses}
              >
                {years.map((year) => (
                  <option key={year} value={year}>{`Year ${year}`}</option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </div>
            <div className="relative flex-1">
              <select
                aria-label="Semester"
                value={selectedSemester}
                onChange={(event) => {
                  setSelectedSemester(Number(event.target.value));
                  setShowAll(false);
                }}
                className={selectClasses}
              >
                {semesters.map((semester) => (
                  <option key={semester} value={semester}>{`Semester ${semester}`}</option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </div>
          </div>

          {visibleCourses.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4" data-testid="course-grid">
                {(showAll ? visibleCourses : visibleCourses.slice(0, 4)).map((course) => (
                  <HomeCourseCard
                    key={`${course.id}-${course.code}`}
                    course={course}
                    fallbackCategory={programme.category}
                  />
                ))}
              </div>
              {visibleCourses.length > 4 ? (
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAll((prev) => !prev)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-blue-300 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-border dark:bg-card dark:text-foreground dark:hover:border-primary dark:hover:text-primary"
                  >
                    {showAll ? (
                      'Show fewer courses'
                    ) : (
                      <>
                        {`View all ${visibleCourses.length} courses`}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="rounded-none border border-border bg-card px-6 py-10 text-center">
              <h3 className="text-lg font-bold text-foreground">Coming soon</h3>
              <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
                Modules for this study period are being prepared. Join the newsletter for updates when new course materials are available.
              </p>
              <Link
                href="#newsletter-email"
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-none bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                Notify me
              </Link>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="how-it-works-heading" className="border-t border-border bg-background py-14">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 id="how-it-works-heading" className="text-center text-2xl font-bold text-foreground sm:text-3xl">
            How It Works
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
            {[
              ['1', 'Create your account', 'Sign up free and choose your university.'],
              ['2', 'Pick your courses', 'Get past papers, notes and quizzes for your programme and year.'],
              ['3', 'Study or book a tutor', 'Practise on your own, or get one-on-one help from a verified tutor.'],
            ].map(([number, title, description]) => (
              <div key={number} className="flex items-start gap-4">
                <span className="text-4xl font-bold leading-none text-foreground">{number}</span>
                <div>
                  <h3 className="font-bold text-foreground">{title}</h3>
                  <p className="mt-1 text-muted-foreground">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}