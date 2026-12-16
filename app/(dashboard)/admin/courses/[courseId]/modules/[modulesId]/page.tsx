export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Plus, BookOpen, Users, PlayCircle, Calendar } from 'lucide-react';
import ModuleList from '@/components/ModuleList';
import { formatDate } from '@/lib/date-format';

interface PageProps {
  params: Promise<{ courseId: string }>;  // ✅ Changed from 'id' to 'courseId'
}

export default async function AdminCourseDetailPage({ params }: PageProps) {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const { courseId } = await params;

  const courseData = await prisma.course.findUnique({
    where: { id: courseId },  // ✅ Use courseId
    include: {
      modules: {
        orderBy: { order: 'asc' },
        include: {
          lessons: {
            orderBy: { order: 'asc' },
            include: {
              video: true,
              slides: true,
              quiz: true,
            },
          },
        },
      },
      enrollments: {
        include: {
          user: {
            select: { name: true, email: true },
          },
        },
      },
      creator: {
        select: { name: true, email: true },
      },
    },
  });

  if (!courseData) {
    notFound();
  }
  const cd = courseData!;

  // Convert dates to strings
  const course = {
    ...cd,
    createdAt: cd.createdAt.toISOString(),
    updatedAt: cd.updatedAt.toISOString(),
    modules: cd.modules.map((mod) => ({
      ...mod,
      createdAt: mod.createdAt.toISOString(),
      updatedAt: mod.updatedAt.toISOString(),
      lessons: mod.lessons.map((lesson) => ({
        ...lesson,
        createdAt: lesson.createdAt.toISOString(),
        updatedAt: lesson.updatedAt.toISOString(),
      })),
    })),
    enrollments: cd.enrollments.map((enrollment) => ({
      ...enrollment,
      enrolledAt: enrollment.enrolledAt.toISOString(),
    })),
  };

  const totalLessons = course.modules.reduce(
    (acc, module) => acc + module.lessons.length,
    0
  );

  return (
    <div className="max-w-page mx-auto">
      <Link
        href="/admin/courses"
        className="inline-flex items-center gap-2 text-muted-foreground dark:text-muted-foreground hover:text-foreground mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Courses
      </Link>

      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 mb-8">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono bg-muted text-muted-foreground dark:text-muted-foreground px-2 py-1 rounded">
                {course.code}
              </span>
              <span className={`text-xs px-2.5 py-1 rounded-full ${
                course.isPublished
                  ? 'bg-success-bg dark:bg-success-bg text-success dark:text-success'
                  : 'bg-muted text-muted-foreground dark:text-muted-foreground'
              }`}>
                {course.isPublished ? 'Published' : 'Draft'}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-foreground mt-2">
              {course.title}
            </h1>
            {course.description && (
              <p className="text-muted-foreground dark:text-foreground mt-2 max-w-prose">
                {course.description}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Link
              href={`/admin/courses/${course.id}/edit`}
              className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-hover transition text-sm"
            >
              Edit Course
            </Link>
            <Link
              href={`/admin/courses/${course.id}/modules/create`}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition text-sm flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Add Module
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 mt-6 pt-6 border-t border-border dark:border-border">
          <div className="flex items-center gap-2 text-sm text-muted-foreground dark:text-muted-foreground">
            <BookOpen className="w-4 h-4" />
            {course.modules.length} Modules
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground dark:text-muted-foreground">
            <PlayCircle className="w-4 h-4" />
            {totalLessons} Lessons
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground dark:text-muted-foreground">
            <Users className="w-4 h-4" />
            {course.enrollments.length} Students Enrolled
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground dark:text-muted-foreground">
            <Calendar className="w-4 h-4" />
            Created {formatDate(course.createdAt)}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Modules</h2>
        <ModuleList modules={course.modules} courseId={course.id} isAdmin={true} />
      </div>
    </div>
  );
}