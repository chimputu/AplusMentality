'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { CourseCard } from '@/components/course-card';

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

export function CourseJourneySection({
  courses = [],
}: {
  courses?: CourseJourneyCourse[];
}) {
  const [selectedProgrammeKey, setSelectedProgrammeKey] = useState('natural-sciences');
  const [selectedYear, setSelectedYear] = useState(1);
  const [selectedSemester, setSelectedSemester] = useState(1);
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

  const periodLabel = `Year ${selectedYear}, Semester ${selectedSemester}`;
  const helperText = 'Use the Year and Semester menus above to view other modules.';
  const selectClasses =
    'min-h-11 w-full cursor-pointer appearance-none rounded-none border border-[#E5E7EB] bg-white py-2 pl-4 pr-10 text-sm font-medium text-[#1F2937] transition-colors hover:bg-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]';

  return (
    <>
      <section aria-labelledby="course-journey-heading" className="bg-white py-12 sm:py-14">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <header className="mb-8 text-center">
            <h2 id="course-journey-heading" className="text-2xl font-bold text-[#111827] sm:text-3xl">
              Your Course Journey
            </h2>
            <p className="mx-auto mt-2 max-w-3xl text-sm text-[#6B7280] sm:text-base">
              Select your programme and year of study to see the exact course modules you will be taking.
            </p>
          </header>

          <div>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-[#111827]">Explore Programmes</h3>
                <p className="mt-1 text-sm text-[#6B7280]">
                  Pick your field of study, select your term, and unlock every course.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/courses"
                  className="inline-flex min-h-11 items-center justify-center rounded-none border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  View more
                </Link>
                <button
                  type="button"
                  aria-label="Scroll programmes left"
                  onClick={() => scrollProgrammes(-1)}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-none border border-[#E5E7EB] bg-white text-[#374151] transition-colors hover:bg-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]"
                >
                  <ChevronLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Scroll programmes right"
                  onClick={() => scrollProgrammes(1)}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-none border border-[#E5E7EB] bg-white text-[#374151] transition-colors hover:bg-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]"
                >
                  <ChevronRight className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="border-b border-[#E5E7EB]">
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
                        }
                      }}
                      className={`-mb-px min-h-11 shrink-0 rounded-none border-b-2 px-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        active
                          ? 'border-blue-500 font-semibold text-[#111827]'
                          : 'border-transparent font-medium text-[#6B7280] hover:border-blue-500/40 hover:text-[#111827]'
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
                onChange={(event) => setSelectedYear(Number(event.target.value))}
                className={selectClasses}
              >
                {years.map((year) => (
                  <option key={year} value={year}>{`Year ${year}`}</option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#374151]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </div>
            <div className="relative flex-1">
              <select
                aria-label="Semester"
                value={selectedSemester}
                onChange={(event) => setSelectedSemester(Number(event.target.value))}
                className={selectClasses}
              >
                {semesters.map((semester) => (
                  <option key={semester} value={semester}>{`Semester ${semester}`}</option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#374151]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </div>
          </div>

          <p role="status" aria-live="polite" className="mb-5 text-center text-sm text-[#6B7280]">
            Showing: <strong className="font-semibold text-[#111827]">{programme.label}</strong>
            {' • '}
            <strong className="font-semibold text-[#111827]">{periodLabel}</strong>
            {' modules ('}
            <strong className="font-semibold text-[#111827]">{visibleCourses.length} Courses Available</strong>
            {')'}
          </p>

          {visibleCourses.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="course-grid">
              {visibleCourses.map((course) => (
                <CourseCard
                  key={`${course.id}-${course.code}`}
                  code={course.code}
                  category={course.category || programme.category}
                  title={course.title}
                  description={course.description}
                  image={course.thumbnail}
                  imageAlt={course.title}
                  priceLabel={course.isFree ? 'Free' : 'Paid access'}
                  href={course.href}
                  compact
                />
              ))}
            </div>
          ) : (
            <div className="rounded-none border border-[#E5E7EB] bg-white px-6 py-10 text-center">
              <h3 className="text-lg font-bold text-[#111827]">Coming soon</h3>
              <p className="mx-auto mt-2 max-w-xl text-sm text-[#6B7280]">
                Modules for this study period are being prepared. Join the newsletter for updates when new course materials are available.
              </p>
              <Link
                href="#newsletter-email"
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-none bg-[#111827] px-5 text-sm font-semibold text-white hover:bg-[#1F2937] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] focus-visible:ring-offset-2"
              >
                Notify me
              </Link>
            </div>
          )}

          <p className="mt-5 text-center text-sm text-[#6B7280]">{helperText}</p>
        </div>
      </section>

      <section aria-labelledby="how-it-works-heading" className="border-t border-[#E5E7EB] bg-white py-14">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 id="how-it-works-heading" className="text-center text-2xl font-bold text-[#111827] sm:text-3xl">
            How It Works
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
            {[
              ['1', 'Create your account', 'Sign up free and choose your university.'],
              ['2', 'Pick your courses', 'Get past papers, notes and quizzes for your programme and year.'],
              ['3', 'Study or book a tutor', 'Practise on your own, or get one-on-one help from a verified tutor.'],
            ].map(([number, title, description]) => (
              <div key={number} className="flex items-start gap-4">
                <span className="text-4xl font-bold leading-none text-[#111827]">{number}</span>
                <div>
                  <h3 className="font-bold text-[#111827]">{title}</h3>
                  <p className="mt-1 text-[#6B7280]">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}