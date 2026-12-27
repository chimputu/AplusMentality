import { Button } from '@/components/ui/button';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { getScopeContext, buildCourseCatalogueScopeWhere } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { BookOpen, GraduationCap, Users, PlayCircle, Building2, Video } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-shell';
import { CourseCard } from '@/components/course-card';

export default async function StudentCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ university?: string }>;
}) {
  const { userId } = await requireAuth(['STUDENT']);
  const scope = await getScopeContext();
  const params = await searchParams;
  const universityId = params.university || null;

  // Get enrolled courses with error handling
  const enrollmentsData = await (prisma.enrollment.findMany({
      where: { userId },
      include: {
        course: {
          include: {
            _count: {
              select: { videos: true },
            },
            modules: {
              include: {
                lessons: {
                  include: {
                    completions: {
                      where: { userId },
                      select: { id: true },
                    },
                  },
                },
              },
            },
            creator: {
              select: { name: true },
            },
            tutor: { select: { fullName: true } },
            programme: {
              select: { institution: { select: { id: true, name: true } } },
            },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    })).catch((err: unknown) => {
    console.error('[StudentCourses] Failed to fetch enrollments:', err);
    return [];
  });

  // ✅ Convert dates with null safety
  const enrollments = (Array.isArray(enrollmentsData) ? enrollmentsData : []).map((e) => ({
    ...e,
    enrolledAt: e.enrolledAt?.toISOString() ?? new Date().toISOString(),
    course: {
      ...e.course,
      createdAt: e.course?.createdAt?.toISOString() ?? new Date().toISOString(),
      modules: (Array.isArray(e.course?.modules) ? e.course.modules : []).map((m) => ({
        ...m,
        createdAt: m.createdAt?.toISOString() ?? new Date().toISOString(),
        lessons: (Array.isArray(m.lessons) ? m.lessons : []).map((l) => ({
          ...l,
          createdAt: l.createdAt?.toISOString() ?? new Date().toISOString(),
        })),
      })),
    },
  }));

  // Filter enrolled courses by university if selected
  const filteredEnrollments = universityId
    ? enrollments.filter((e) => e.course.programme?.institution?.id === universityId)
    : enrollments;

  // Get available courses with error handling
  // Catalogue browsing: published courses in the student's own institution & programme
  const scopeWhere = buildCourseCatalogueScopeWhere(scope);
  const availableCoursesData = await prisma.course.findMany({
    where: {
      AND: [
        scopeWhere,
        ...(universityId ? [{ programme: { institutionId: universityId } }] : []),
        {
          NOT: {
            enrollments: {
              some: { userId },
            },
          },
        },
      ],
    },
    include: {
      modules: {
        include: {
          lessons: true,
        },
      },
      creator: {
        select: { name: true },
      },
      tutor: { select: { fullName: true } },
      programme: {
        select: { institution: { select: { id: true, name: true, slug: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 12,
  }).catch((err: unknown) => {
    console.error('[StudentCourses] Failed to fetch available courses:', err);
    return [];
  });

  // ✅ Convert dates with null safety
  const availableCourses = (Array.isArray(availableCoursesData) ? availableCoursesData : []).map((c) => ({
    ...c,
    createdAt: c.createdAt?.toISOString() ?? new Date().toISOString(),
    modules: (Array.isArray(c.modules) ? c.modules : []).map((m) => ({
      ...m,
      createdAt: m.createdAt?.toISOString() ?? new Date().toISOString(),
      lessons: (Array.isArray(m.lessons) ? m.lessons : []).map((l) => ({
        ...l,
        createdAt: l.createdAt?.toISOString() ?? new Date().toISOString(),
      })),
    })),
  }));

  // Fetch university name for the filter indicator
  const selectedUniversity = universityId
    ? await prisma.legacyUniversity.findUnique({
        where: { id: universityId },
        select: { name: true, code: true },
      }).catch((err: unknown) => {
        console.error('[StudentCourses] Failed to fetch university:', err);
        return null;
      })
    : null;

  return (
    <div className="max-w-page mx-auto">
      <div className="mb-6">
        <PageHeader
          title="My Courses"
          description={
            selectedUniversity
              ? `Viewing courses for ${selectedUniversity.name} (${selectedUniversity.code})`
              : 'Your enrolled courses and progress'
          }
        />
        {universityId && (
          <p className="mt-1 flex items-center gap-1 text-xs text-primary">
            <Building2 className="w-3 h-3" />
            Filtered by university — use the sidebar to switch
          </p>
        )}
      </div>

      {/* Enrolled Courses */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          Enrolled Courses ({filteredEnrollments.length})
        </h2>

        {filteredEnrollments.length === 0 ? (
          <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
            <BookOpen className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground">
              {universityId ? 'No courses for this university' : 'No courses enrolled'}
            </h3>
            <p className="text-muted-foreground text-sm mt-1">
              {universityId
                ? 'Try selecting a different university from the sidebar.'
                : 'Browse available courses below and start learning!'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredEnrollments.map((enrollment) => {
              const { course } = enrollment;
              const totalLessons = course.modules.reduce(
                (acc: number, m: { lessons: unknown[] }) => acc + m.lessons.length,
                0
              );
              const videoLessons = course.modules.flatMap((m) =>
                [...m.lessons]
                  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                  .filter((l) => l.videoId),
              );
              const totalVideos = course._count?.videos ?? videoLessons.length;
              const watchedVideos = videoLessons.filter(
                (l: { completions?: unknown[] }) => (l.completions?.length ?? 0) > 0,
              ).length;
              const nextUnwatchedLesson = videoLessons.find(
                (l: { completions?: unknown[] }) => (l.completions?.length ?? 0) === 0,
              );
              const progress = enrollment.progress || 0;
              const institutionName = course.programme?.institution?.name || null;

              return (
                <CourseCard
                  key={enrollment.id}
                  code={course.code}
                  category={course.category || institutionName || 'General'}
                  title={course.title}
                  description={course.description}
                  image={course.thumbnail}
                  imageAlt={course.title}
                  priceLabel="Enrolled"
                  tutorName={course.tutor?.fullName}
                  href={`/student/courses/${course.id}`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                      {institutionName && (
                        <span className="flex items-center gap-1">
                          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {institutionName}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        {course.modules.length} modules
                      </span>
                      <span className="flex items-center gap-1">
                        <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        {totalLessons} lessons
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {course.creator?.name || 'Unknown'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                        {watchedVideos} / {totalVideos} videos watched
                      </span>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#64748B]">{progress}% complete</span>
                        <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#166534]">
                          {progress}%
                        </span>
                      </div>
                      <div
                        className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
                        role="progressbar"
                        aria-valuenow={progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`Course progress: ${progress}%`}
                      >
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-500"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    {nextUnwatchedLesson && (
                      <Link
                        href={`/student/lessons/${nextUnwatchedLesson.id}`}
                        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                      >
                        <Video className="h-4 w-4" aria-hidden="true" />
                        Watch next video
                      </Link>
                    )}
                  </div>
                </CourseCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Available Courses */}
      {availableCourses.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Available Courses ({availableCourses.length})
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {availableCourses.map((course) => {
              const totalLessons = course.modules.reduce(
                (acc: number, m: { lessons: unknown[] }) => acc + m.lessons.length,
                0
              );
              const institutionName = course.programme?.institution?.name || course.programme?.institution?.name || null;
              const institutionSlug = course.programme?.institution?.slug || null;
              const exploreHref = institutionSlug
                ? `/explore/${institutionSlug}/courses/${encodeURIComponent(course.code)}`
                : '/explore';

              return (
                <CourseCard
                  key={course.id}
                  code={course.code}
                  category={course.category || institutionName || 'General'}
                  title={course.title}
                  description={course.description}
                  image={course.thumbnail}
                  imageAlt={course.title}
                  priceLabel="Free"
                  tutorName={course.tutor?.fullName}
                  href={exploreHref}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                      {institutionName && (
                        <span className="flex items-center gap-1">
                          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {institutionName}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        {course.modules.length} modules
                      </span>
                      <span className="flex items-center gap-1">
                        <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        {totalLessons} lessons
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {course.creator?.name || 'Unknown'}
                      </span>
                    </div>

                    <form action="/api/enrollments" method="POST">
                      <input type="hidden" name="courseId" value={course.id} />
                      <Button variant="default" className="min-h-11 w-full" type="submit">
                        <GraduationCap className="h-4 w-4" aria-hidden="true" />
                        Enroll Now
                      </Button>
                    </form>
                  </div>
                </CourseCard>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}