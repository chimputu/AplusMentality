'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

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
}

interface ProgrammeDefinition {
  key: string;
  name: string;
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
    years: 1,
    periodType: 'SEMESTER',
    aliases: ['Bachelor of Natural Sciences', 'BSc Natural Sciences', 'Natural Sciences', 'BSc NS', 'BNS'],
    category: 'Natural Sciences',
    helperCaption: '1-Year Programme • Semester-Based Curriculum • Bachelor of Natural Sciences',
  },
  {
    key: 'computer-science',
    name: 'Computer Science (BSc)',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Computer Science (BSc)', 'BSc Computer Science', 'Computer Science', 'BSC-CS'],
    category: 'Computer Science',
    helperCaption: '4-Year Computing Curriculum • Computer Science (BSc)',
  },
  {
    key: 'law',
    name: 'Bachelor of Laws (LLB)',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Bachelor of Laws (LLB)', 'Bachelor of Laws', 'LLB', 'Law'],
    category: 'Law',
    helperCaption: '4-Year Law Curriculum • Bachelor of Laws (LLB)',
  },
  {
    key: 'civil-engineering',
    name: 'Civil Engineering (BEng)',
    years: 5,
    periodType: 'YEAR',
    aliases: ['Civil Engineering (BEng)', 'Civil Engineering', 'BEng Civil'],
    category: 'Engineering',
    helperCaption: '5-Year Engineering Curriculum • Civil Engineering (BEng)',
  },
  {
    key: 'nursing',
    name: 'Nursing (BSc)',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Nursing (BSc)', 'Bachelor of Nursing', 'Nursing', 'BSc Nursing'],
    category: 'Health Sciences',
    helperCaption: '4-Year Health Sciences Curriculum • Nursing (BSc)',
  },
  {
    key: 'pharmacy',
    name: 'Pharmacy (BPharm)',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Pharmacy (BPharm)', 'Bachelor of Pharmacy', 'Pharmacy', 'BPharm'],
    category: 'Health Sciences',
    helperCaption: '4-Year Health Sciences Curriculum • Pharmacy (BPharm)',
  },
  {
    key: 'business-administration',
    name: 'Business Administration (BBA)',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Business Administration (BBA)', 'Business Administration', 'BBA'],
    category: 'Business',
    helperCaption: '4-Year Business Curriculum • Business Administration (BBA)',
  },
  {
    key: 'education',
    name: 'Education (BEd)',
    years: 4,
    periodType: 'YEAR',
    aliases: ['Education (BEd)', 'Bachelor of Education', 'Education', 'BEd'],
    category: 'Education',
    helperCaption: '4-Year Education Curriculum • Education (BEd)',
  },
  {
    key: 'medicine',
    name: 'Medicine & Surgery (MBChB)',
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

function CourseCard({
  course,
  fallbackCategory,
}: {
  course: CourseJourneyCourse;
  fallbackCategory: string;
}) {
  const category = course.category || fallbackCategory;
  const categoryClass = /medical|health|nursing|pharmacy/i.test(category)
    ? 'bg-blue-100 text-blue-800'
    : /natural/i.test(category)
      ? 'bg-green-100 text-green-800'
      : 'bg-slate-100 text-slate-700';

  return (
    <article className="flex min-w-0 flex-row items-stretch gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="relative min-h-[150px] w-[42%] shrink-0 self-stretch overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
        {course.thumbnail ? (
          <Image
            src={course.thumbnail}
            alt={course.title}
            fill
            sizes="(max-width: 767px) 42vw, (max-width: 1023px) 20vw, 14vw"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full min-h-[150px] items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs font-medium text-slate-400">
            Course Image
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {course.code}
            </p>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${categoryClass}`}>
              {category}
            </span>
          </div>
          <h3 className="mt-1 text-base font-bold leading-snug text-slate-900">
            {course.title}
          </h3>
          {course.description && (
            <p className="mt-1 line-clamp-2 text-sm text-slate-600">
              {course.description}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
          {course.isFree ? (
            <span className="rounded-full bg-[#F59E0B] px-3 py-1 text-xs font-semibold text-slate-950">
              Free
            </span>
          ) : (
            <span aria-hidden="true" />
          )}
          <Link
            href={course.href}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            Explore <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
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
  const [selectedPeriod, setSelectedPeriod] = useState(1);
  const programmeScrollerRef = useRef<HTMLDivElement>(null);
  const programme = PROGRAMMES.find(({ key }) => key === selectedProgrammeKey) ?? PROGRAMMES[0];
  const periods = Array.from({ length: programme.periodType === 'SEMESTER' ? 2 : programme.years }, (_, index) => index + 1);

  const visibleCourses = useMemo(() => {
    const matchingCourses = courses.filter((course) => courseMatchesProgramme(course, programme));
    const periodCourses = matchingCourses.filter((course) => {
      if (programme.periodType === 'SEMESTER') {
        const year = course.yearNumber ?? course.year;
        return (year === null || year === 1) && getSemesterNumber(course.period) === selectedPeriod;
      }
      return (course.yearNumber ?? course.year) === selectedPeriod;
    });

    const fallbackCourses = programme.key === 'natural-sciences'
      ? NATURAL_SCIENCES_FALLBACK.filter(
          (course) => getSemesterNumber(course.period) === selectedPeriod,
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
  }, [courses, programme, selectedPeriod]);

  const scrollProgrammes = (direction: -1 | 1) => {
    const scroller = programmeScrollerRef.current;
    if (!scroller) return;

    scroller.scrollBy({
      left: direction * Math.max(scroller.clientWidth * 0.75, 220),
      behavior: 'smooth',
    });
  };

  const periodLabel = programme.periodType === 'SEMESTER'
    ? `Year 1, Semester ${selectedPeriod}`
    : `Year ${selectedPeriod}`;
  const upcomingYears = periods.filter((period) => period > selectedPeriod);
  const helperText = programme.periodType === 'SEMESTER'
    ? `Select Semester ${selectedPeriod === 1 ? 2 : 1} on the slider above to view ${selectedPeriod === 1 ? 'second' : 'first'} semester modules.`
    : upcomingYears.length > 0
      ? `Select ${upcomingYears.map((year) => `Year ${year}`).join(', ')} on the slider above to view upcoming modules.`
      : 'You are viewing the final year. Select an earlier year on the slider above to revisit its modules.';

  return (
    <>
      <section aria-labelledby="course-journey-heading" className="bg-[#F8FAFC] py-12 sm:py-14">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <header className="mb-8 text-center">
            <h2 id="course-journey-heading" className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Your Course Journey
            </h2>
            <p className="mx-auto mt-2 max-w-3xl text-sm text-slate-600 sm:text-base">
              Select your programme and year of study to see the exact course modules you will be taking.
            </p>
          </header>

          <div className="mb-7">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900">Programme Navbar Slider</h3>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  aria-label="Scroll programmes left"
                  onClick={() => scrollProgrammes(-1)}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <ChevronLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Scroll programmes right"
                  onClick={() => scrollProgrammes(1)}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <ChevronRight className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              ref={programmeScrollerRef}
              className="flex gap-2 overflow-x-auto whitespace-nowrap scroll-smooth hide-scrollbar"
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
                        setSelectedPeriod(1);
                      }
                    }}
                    className={`min-h-11 shrink-0 rounded-full border px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                      active
                        ? 'border-[#2563EB] bg-[#2563EB] text-white'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-7">
            <h3 className="mb-3 text-center text-base font-bold text-slate-900">
              {programme.periodType === 'SEMESTER'
                ? 'Semesters of Study (1-Year Programme)'
                : 'Years of Study'}
            </h3>
            <div className="overflow-x-auto hide-scrollbar">
              <div
                className={`relative mx-auto grid gap-2 ${programme.periodType === 'SEMESTER' ? 'grid-cols-2' : 'min-w-[34rem] md:min-w-0'}`}
                style={{ gridTemplateColumns: `repeat(${periods.length}, minmax(0, 1fr))` }}
              >
                <span aria-hidden="true" className="absolute left-[8%] right-[8%] top-1/2 h-px -translate-y-1/2 bg-slate-200" />
                {periods.map((period) => {
                  const active = period === selectedPeriod;
                  const label = programme.periodType === 'SEMESTER' ? `Semester ${period}` : `Year ${period}`;
                  return (
                    <button
                      key={period}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedPeriod(period)}
                      className={`relative z-10 min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                        active
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-slate-300 bg-white text-slate-900 hover:border-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            <p className="mt-3 text-center text-sm text-slate-600">{programme.helperCaption}</p>
          </div>

          <p role="status" aria-live="polite" className="mb-4 text-center text-sm text-slate-600">
            Showing: <strong className="font-semibold text-slate-900">{programme.name}</strong>
            {' • '}
            <strong className="font-semibold text-slate-900">{periodLabel}</strong>
            {' modules ('}
            <strong className="font-semibold text-slate-900">{visibleCourses.length} Courses Available</strong>
            {')'}
          </p>

          {visibleCourses.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3" data-testid="course-grid">
              {visibleCourses.map((course) => (
                <CourseCard key={`${course.id}-${course.code}`} course={course} fallbackCategory={programme.category} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center shadow-sm">
              <h3 className="text-lg font-bold text-slate-900">Coming soon</h3>
              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
                Modules for this study period are being prepared. Join the newsletter for updates when new course materials are available.
              </p>
              <Link
                href="#newsletter-email"
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[#2563EB] px-5 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
              >
                Notify me
              </Link>
            </div>
          )}

          <p className="mt-5 text-center text-sm text-slate-600">{helperText}</p>
        </div>
      </section>

      <section aria-labelledby="how-it-works-heading" className="bg-white py-14">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 id="how-it-works-heading" className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">
            How It Works
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
            {[
              ['1', 'Create your account', 'Sign up free and choose your university.'],
              ['2', 'Pick your courses', 'Get past papers, notes and quizzes for your programme and year.'],
              ['3', 'Study or book a tutor', 'Practise on your own, or get one-on-one help from a verified tutor.'],
            ].map(([number, title, description]) => (
              <div key={number} className="flex items-start gap-4">
                <span className="text-4xl font-bold leading-none text-[#2563EB]">{number}</span>
                <div>
                  <h3 className="font-bold text-slate-900">{title}</h3>
                  <p className="mt-1 text-slate-600">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}