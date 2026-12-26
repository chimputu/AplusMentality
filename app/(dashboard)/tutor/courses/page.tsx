import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getScopeContext, buildCourseScopeWhere } from '@/lib/auth/scope';
import { BookOpen, Users, PlayCircle } from 'lucide-react';
import { CourseCard } from '@/components/course-card';

export default async function TutorCoursesPage() {
  await requireAuth(['TUTOR', 'LECTURER']);

  const scope = await getScopeContext();
  const where = buildCourseScopeWhere(scope);

  // Fetch courses scoped to tutor's university
  const coursesData = await (prisma.course.findMany({
      where,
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
        _count: {
          select: { enrollments: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })).catch((err: unknown) => {
    console.error('[TutorCourses] Failed to fetch courses:', err);
    return [];
  });

  const courses = (Array.isArray(coursesData) ? coursesData : []).map((c) => ({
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

  return (
    <div className="max-w-page mx-auto">
      <PageHeader title={<>Courses</>} description={<>Open a course to review its modules, lessons, slides, videos and quizzes</>} className="mb-6" />

      {courses.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <BookOpen className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No courses available
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Courses will appear here when they are published
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const totalLessons = course.modules.reduce(
              (acc: number, m: { lessons: unknown[] }) => acc + m.lessons.length,
              0
            );

            return (
              <CourseCard
                key={course.id}
                code={course.code}
                category={course.category || 'General'}
                title={course.title}
                description={course.description}
                image={course.thumbnail}
                imageAlt={course.title}
                tutorName={course.tutor?.fullName}
                href={`/tutor/courses/${course.id}`}
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#64748B]">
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
                    {course._count?.enrollments || 0} enrolled
                  </span>
                </div>
              </CourseCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
