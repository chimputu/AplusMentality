export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { BookOpen, Users, PlayCircle, Plus } from 'lucide-react';
import { CourseCard } from '@/components/course-card';

export default async function LecturerCoursesPage() {
  const { userId } = await requireAuth(['LECTURER']);

  let coursesData: any[] = [];
  try {
    coursesData = await prisma.course.findMany({
      where: { createdBy: userId },
      include: {
        modules: {
          include: {
            lessons: true,
          },
        },
        _count: {
          select: { enrollments: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  } catch (err) {
    console.error('[LecturerCourses] Failed to fetch courses:', err);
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
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">My Courses</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Courses you have created
          </p>
        </div>
        <Link
          href="/admin/courses/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-sm font-medium transition"
        >
          <Plus className="w-4 h-4" />
          New Course
        </Link>
      </div>

      {courses.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <BookOpen className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No courses yet
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Create your first course to get started
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const totalLessons = course.modules.reduce(
              (acc: number, m: any) => acc + m.lessons.length,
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
                priceLabel="Free"
                href={`/materials?courseId=${course.id}`}
                statusBadge={
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-bold shadow-sm ${
                      course.isPublished
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${course.isPublished ? 'bg-emerald-500' : 'bg-amber-500'}`}
                      aria-hidden="true"
                    />
                    {course.isPublished ? 'Published' : 'Draft'}
                  </span>
                }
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
