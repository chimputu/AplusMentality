import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getScopeContext, buildCourseScopeWhere } from '@/lib/auth/scope';
import Link from 'next/link';
import { BookOpen, Users, PlayCircle } from 'lucide-react';

export default async function TutorCoursesPage() {
  await requireAuth(['TUTOR', 'LECTURER']);

  const scope = await getScopeContext();
  const where = buildCourseScopeWhere(scope);

  // Fetch courses scoped to tutor's university
  let coursesData: any[] = [];
  try {
    coursesData = await prisma.course.findMany({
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
        _count: {
          select: { enrollments: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  } catch (err) {
    console.error('[TutorCourses] Failed to fetch courses:', err);
  }

  const courses = (Array.isArray(coursesData) ? coursesData : []).map((c: any) => ({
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

  return (
    <div className="max-w-page mx-auto">
      <PageHeader title={<>Courses</>} description={<>Browse available courses for tutoring</>} className="mb-6" />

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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => {
            const totalLessons = course.modules.reduce(
              (acc: number, m: any) => acc + m.lessons.length,
              0
            );

            return (
              <div
                key={course.id}
                className="bg-card rounded-xl shadow-sm border border-border dark:border-border overflow-hidden hover:shadow-md transition"
              >
                <div className="p-6">
                  <div>
                    <span className="text-xs font-mono bg-muted dark:bg-gray-700 text-muted-foreground px-2 py-1 rounded">
                      {course.code}
                    </span>
                    <h3 className="font-semibold text-foreground mt-2 line-clamp-1">
                      {course.title}
                    </h3>
                  </div>

                  {course.description && (
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                      {course.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-muted-foreground">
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
                      {course._count?.enrollments || 0} enrolled
                    </span>
                  </div>

                  <div className="mt-4 pt-4 border-t border-border dark:border-border">
                    <Link
                      href={`/tutor/specialties`}
                      className="text-sm font-medium text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 transition"
                    >
                      Add to specialties →
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
