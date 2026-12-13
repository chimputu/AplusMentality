export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { getScopeContext, buildCourseScopeWhere } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { BookOpen, GraduationCap, Users, PlayCircle, Building2, Video } from 'lucide-react';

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
  let enrollmentsData: any[] = [];
  try {
    enrollmentsData = await prisma.enrollment.findMany({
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
            programme: {
              select: { institution: { select: { id: true, name: true } } },
            },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });
  } catch (err) {
    console.error('[StudentCourses] Failed to fetch enrollments:', err);
  }

  // ✅ Convert dates with null safety
  const enrollments = (Array.isArray(enrollmentsData) ? enrollmentsData : []).map((e: any) => ({
    ...e,
    enrolledAt: e.enrolledAt?.toISOString() ?? new Date().toISOString(),
    course: {
      ...e.course,
      createdAt: e.course?.createdAt?.toISOString() ?? new Date().toISOString(),
      modules: (Array.isArray(e.course?.modules) ? e.course.modules : []).map((m: any) => ({
        ...m,
        createdAt: m.createdAt?.toISOString() ?? new Date().toISOString(),
        lessons: (Array.isArray(m.lessons) ? m.lessons : []).map((l: any) => ({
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
  // SECURITY: Scope the query to the user's university, year, and semester
  let availableCoursesData: any[] = [];
  try {
    const scopeWhere = buildCourseScopeWhere(scope);
    availableCoursesData = await prisma.course.findMany({
      where: {
        ...scopeWhere,
        ...(universityId ? { programme: { institutionId: universityId } } : {}),
        NOT: {
          enrollments: {
            some: { userId },
          },
        },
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
        programme: {
          select: { institution: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 12,
    });
  } catch (err) {
    console.error('[StudentCourses] Failed to fetch available courses:', err);
  }

  // ✅ Convert dates with null safety
  const availableCourses = (Array.isArray(availableCoursesData) ? availableCoursesData : []).map((c: any) => ({
    ...c,
    createdAt: c.createdAt?.toISOString() ?? new Date().toISOString(),
    modules: (Array.isArray(c.modules) ? c.modules : []).map((m: any) => ({
      ...m,
      createdAt: m.createdAt?.toISOString() ?? new Date().toISOString(),
      lessons: (Array.isArray(m.lessons) ? m.lessons : []).map((l: any) => ({
        ...l,
        createdAt: l.createdAt?.toISOString() ?? new Date().toISOString(),
      })),
    })),
  }));

  // Fetch university name for the filter indicator
  let selectedUniversity: any = null;
  if (universityId) {
    try {
      selectedUniversity = await prisma.legacyUniversity.findUnique({
        where: { id: universityId },
        select: { name: true, code: true },
      });
    } catch (err) {
      console.error('[StudentCourses] Failed to fetch university:', err);
    }
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">My Courses</h1>
        <p className="text-gray-600 dark:text-gray-400 text-sm">
          {selectedUniversity
            ? `Viewing courses for ${selectedUniversity.name} (${selectedUniversity.code})`
            : 'Your enrolled courses and progress'}
        </p>
        {universityId && (
          <p className="text-xs text-blue-600 dark:text-blue-400 mt-1 flex items-center gap-1">
            <Building2 className="w-3 h-3" />
            Filtered by university — use the sidebar to switch
          </p>
        )}
      </div>

      {/* Enrolled Courses */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4">
          Enrolled Courses ({filteredEnrollments.length})
        </h2>

        {filteredEnrollments.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-12 text-center">
            <BookOpen className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">
              {universityId ? 'No courses for this university' : 'No courses enrolled'}
            </h3>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
              {universityId
                ? 'Try selecting a different university from the sidebar.'
                : 'Browse available courses below and start learning!'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEnrollments.map((enrollment) => {
              const { course } = enrollment;
              const totalLessons = course.modules.reduce(
                (acc: number, m: any) => acc + m.lessons.length,
                0
              );
              const videoLessons = course.modules.flatMap((m: any) =>
                [...m.lessons]
                  .sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))
                  .filter((l: any) => l.videoId),
              );
              const totalVideos = course._count?.videos ?? videoLessons.length;
              const watchedVideos = videoLessons.filter(
                (l: any) => (l.completions?.length ?? 0) > 0,
              ).length;
              const nextUnwatchedLesson = videoLessons.find(
                (l: any) => (l.completions?.length ?? 0) === 0,
              );

              return (
                <div
                  key={enrollment.id}
                  className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden hover:shadow-md transition group"
                >
                  <div className="p-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-xs font-mono bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 px-2 py-1 rounded">
                          {course.code}
                        </span>
                        {course.programme?.institution && (
                          <span className="ml-2 text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 px-2 py-1 rounded flex items-center gap-1 inline-flex">
                            <Building2 className="w-3 h-3" />
                            {course.programme.institution.name}
                          </span>
                        )}
                        <h3 className="font-semibold text-gray-800 dark:text-gray-100 mt-2 line-clamp-1">
                          {course.title}
                        </h3>
                      </div>
                      <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
                        {enrollment.progress || 0}%
                      </span>
                    </div>

                    {course.description && (
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 line-clamp-2">
                        {course.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-gray-500 dark:text-gray-400">
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        {course.modules.length} modules
                      </span>
                      <span className="flex items-center gap-1">
                        <PlayCircle className="w-3.5 h-3.5" />
                        {totalLessons} lessons
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {course.creator.name || 'Unknown'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Video className="w-3.5 h-3.5" />
                        {watchedVideos} / {totalVideos} videos watched
                      </span>
                    </div>

                    <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                          style={{ width: `${enrollment.progress || 0}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {enrollment.progress || 0}% complete
                        </span>
                        <div className="flex items-center gap-3">
                          {nextUnwatchedLesson && (
                            <Link
                              href={`/student/lessons/${nextUnwatchedLesson.id}`}
                              className="text-sm font-medium text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition flex items-center gap-1"
                            >
                              <Video className="w-3.5 h-3.5" aria-hidden="true" />
                              Watch next video
                            </Link>
                          )}
                          <Link
                            href={`/student/courses/${course.id}`}
                            className="text-sm font-medium text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 transition flex items-center gap-1"
                          >
                            Continue Learning →
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Available Courses */}
      {availableCourses.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4">
            Available Courses ({availableCourses.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {availableCourses.map((course) => {
              const totalLessons = course.modules.reduce(
                (acc: number, m: any) => acc + m.lessons.length,
                0
              );

              return (
                <div
                  key={course.id}
                  className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden hover:shadow-md transition group"
                >
                  <div className="p-6">
                    <div>
                      <span className="text-xs font-mono bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 px-2 py-1 rounded">
                        {course.code}
                      </span>
                      {course.university && (
                        <span className="ml-2 text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 px-2 py-1 rounded flex items-center gap-1 inline-flex">
                          <Building2 className="w-3 h-3" />
                          {course.university.code}
                        </span>
                      )}
                      <h3 className="font-semibold text-gray-800 dark:text-gray-100 mt-2 line-clamp-1">
                        {course.title}
                      </h3>
                    </div>

                    {course.description && (
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 line-clamp-2">
                        {course.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-gray-500 dark:text-gray-400">
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        {course.modules.length} modules
                      </span>
                      <span className="flex items-center gap-1">
                        <PlayCircle className="w-3.5 h-3.5" />
                        {totalLessons} lessons
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {course.creator.name || 'Unknown'}
                      </span>
                    </div>

                    <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                      <form action="/api/enrollments" method="POST">
                        <input type="hidden" name="courseId" value={course.id} />
                        <button
                          type="submit"
                          className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition text-sm font-medium flex items-center justify-center gap-2"
                        >
                          <GraduationCap className="w-4 h-4" />
                          Enroll Now
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}