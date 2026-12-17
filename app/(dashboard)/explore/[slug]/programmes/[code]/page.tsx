import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BookOpen, GraduationCap, Presentation, FileText,
  Video, ClipboardList, FileQuestion, ChevronRight
} from 'lucide-react';
import { getProgrammeForExploration } from '@/lib/queries/exploration';
import { CourseCard } from '@/components/course-card';

interface PageProps {
  params: Promise<{ slug: string; code: string }>;
}

export default async function ProgrammePage({ params }: PageProps) {
  const { slug, code } = await params;
  const programme = await getProgrammeForExploration(slug, code);

  if (!programme) {
    notFound();
  }

  // Group courses by year
  const coursesByYear: Record<number, typeof programme.courses> = {};
  for (const course of programme.courses) {
    const year = course.yearNumber || 0;
    if (!coursesByYear[year]) coursesByYear[year] = [];
    coursesByYear[year].push(course);
  }
  const sortedYears = Object.keys(coursesByYear)
    .map(Number)
    .filter((y) => y > 0)
    .sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/explore" className="hover:text-foreground">
          Explore
        </Link>
        <ChevronRight className="w-3 h-3" />
        <Link
          href={`/explore/${slug}`}
          className="hover:text-foreground"
        >
          {programme.institution.shortName || programme.institution.name}
        </Link>
        <ChevronRight className="w-3 h-3" />
        <span className="text-foreground">{programme.name}</span>
      </nav>

      {/* Header */}
      <div className="bg-card rounded-2xl border border-border dark:border-border p-6">
        <div className="flex items-start gap-4">
          {programme.institution.logoUrl && (
            <img
              src={programme.institution.logoUrl}
              alt={programme.institution.name}
              className="w-12 h-12 rounded-xl object-contain bg-muted dark:bg-gray-700 p-1"
            />
          )}
          <div>
            <h1 className="text-xl font-bold text-foreground">
              {programme.name}
            </h1>
            <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
              {programme.code && <span className="font-mono">{programme.code}</span>}
              {programme.faculty && (
                <span className="flex items-center gap-1">
                  <GraduationCap className="w-3 h-3" />
                  {programme.faculty.name}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Courses by Year */}
      {sortedYears.length === 0 && programme.courses.length > 0 ? (
        <CourseList courses={programme.courses} institutionSlug={slug} label="All Courses" />
      ) : (
        <div className="space-y-8">
          {sortedYears.map((year) => (
            <CourseList
              key={year}
              courses={coursesByYear[year]}
              institutionSlug={slug}
              label={`Year ${year}`}
            />
          ))}
          {/* Courses without year */}
          {programme.courses.filter((c) => !c.yearNumber).length > 0 && (
            <CourseList
              courses={programme.courses.filter((c) => !c.yearNumber)}
              institutionSlug={slug}
              label="Other Courses"
            />
          )}
        </div>
      )}

      {programme.courses.length === 0 && (
        <div className="text-center py-16 bg-card rounded-2xl border border-border dark:border-border">
          <BookOpen className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-foreground mb-2">
            No courses yet
          </h3>
          <p className="text-muted-foreground">
            Courses for this programme will appear here once added.
          </p>
        </div>
      )}
    </div>
  );
}

function CourseList({
  courses,
  institutionSlug,
  label,
}: {
  courses: Array<{
    id: string;
    code: string;
    title: string;
    description: string | null;
    thumbnail: string | null;
    category: string | null;
    _count: {
      lectureSlides: number;
      tutorialSheets: number;
      pastPapers: number;
      tests: number;
      assignments: number;
      quizzes: number;
      videos: number;
    };
  }>;
  institutionSlug: string;
  label: string;
}) {
  return (
    <div>
      <h2 className="mb-4 text-lg font-semibold text-foreground">{label}</h2>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => {
          const hasResources =
            course._count.lectureSlides > 0 ||
            course._count.pastPapers > 0 ||
            course._count.videos > 0 ||
            course._count.assignments > 0 ||
            course._count.quizzes > 0;

          return (
            <CourseCard
              key={course.id}
              code={course.code}
              category={course.category || 'General'}
              title={course.title}
              description={course.description}
              image={course.thumbnail}
              imageAlt={course.title}
              priceLabel="Free"
              href={`/explore/${institutionSlug}/courses/${course.code}`}
            >
              {hasResources ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#64748B]">
                  {course._count.lectureSlides > 0 && (
                    <span className="flex items-center gap-1">
                      <Presentation className="h-3.5 w-3.5" aria-hidden="true" />
                      {course._count.lectureSlides} slides
                    </span>
                  )}
                  {course._count.pastPapers > 0 && (
                    <span className="flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      {course._count.pastPapers} papers
                    </span>
                  )}
                  {course._count.videos > 0 && (
                    <span className="flex items-center gap-1">
                      <Video className="h-3.5 w-3.5" aria-hidden="true" />
                      {course._count.videos} videos
                    </span>
                  )}
                  {course._count.assignments > 0 && (
                    <span className="flex items-center gap-1">
                      <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                      {course._count.assignments} assignments
                    </span>
                  )}
                  {course._count.quizzes > 0 && (
                    <span className="flex items-center gap-1">
                      <FileQuestion className="h-3.5 w-3.5" aria-hidden="true" />
                      {course._count.quizzes} quizzes
                    </span>
                  )}
                </div>
              ) : null}
            </CourseCard>
          );
        })}
      </div>
    </div>
  );
}
