export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { BookOpen, CheckCircle2, FileEdit, Users } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import CourseList from '@/components/CourseList';

export default async function AdminCoursesPage() {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);

  const coursesData = await prisma.course.findMany({
      where: role === 'ADMIN' && user.institutionId ? { programme: { institutionId: user.institutionId } } : {},
      include: {
        creator: {
          select: { name: true, firstName: true, imageUrl: true },
        },
        tutor: {
          select: { fullName: true, avatarUrl: true },
        },
        programme: {
          select: {
            institution: { select: { shortName: true, name: true } },
          },
        },
        _count: {
          select: {
            modules: true,
            enrollments: true,
            videos: true,
            lectureSlides: true,
            quizzes: true,
            pastPapers: true,
            tutorialSheets: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }).catch((err: unknown) => {
      console.error('[AdminCourses] Failed to fetch courses:', err);
      return [];
    });

  const courses = (Array.isArray(coursesData) ? coursesData : []).map((c) => ({
    ...c,
    createdAt: c.createdAt?.toISOString() ?? new Date().toISOString(),
    // Display fields for the unified course card (institution code + instructor).
    institutionLabel:
      c.programme?.institution?.shortName || c.programme?.institution?.name || c.category || 'General',
    instructorName: c.tutor?.fullName || c.creator?.name || c.creator?.firstName || null,
    instructorImage: c.tutor?.avatarUrl || c.creator?.imageUrl || null,
  }));

  const publishedCount = courses.filter((c) => c.isPublished).length;
  const draftCount = courses.length - publishedCount;
  const totalEnrollments = courses.reduce((sum, c) => sum + (c._count?.enrollments ?? 0), 0);

  // KPI strip (design system §3): identical ice-blue icon badges, bold metric,
  // medium title, muted breakdown subtitle; semantic pill only where it earns its place.
  const kpis = [
    {
      icon: BookOpen,
      value: courses.length,
      title: 'Total Courses',
      subtitle: `${publishedCount} published · ${draftCount} in draft`,
    },
    {
      icon: CheckCircle2,
      value: publishedCount,
      title: 'Published Courses',
      subtitle: courses.length > 0 ? `${Math.round((publishedCount / courses.length) * 100)}% of catalog live` : 'Nothing published yet',
    },
    {
      icon: FileEdit,
      value: draftCount,
      title: 'Draft Courses',
      subtitle: 'Not visible to students',
      pill: `${draftCount} Pending`,
    },
    {
      icon: Users,
      value: totalEnrollments,
      title: 'Total Enrollments',
      subtitle: 'Across all courses',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Courses"
        description="Manage all your courses"
        action={courses.length > 0 ? {
          label: 'Create Course',
          href: '/admin/courses/create',
        } : undefined}
      />

      {courses.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
          {kpis.map(({ icon: Icon, value, title, subtitle, pill }) => (
            <div key={title} className="min-w-0 rounded-card border border-border bg-card p-3 shadow-card sm:p-5">
              <div className="flex items-start justify-between gap-1.5 sm:gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary sm:h-11 sm:w-11 sm:rounded-xl">
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                </span>
                {pill && (
                  <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 sm:px-2.5 sm:py-1 sm:text-xs dark:bg-amber-500/15 dark:text-amber-400">
                    {pill}
                  </span>
                )}
              </div>
              <p className="mt-2 text-xl font-bold tracking-tight text-foreground tabular-nums sm:mt-4 sm:text-3xl">{value}</p>
              <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground sm:mt-1 sm:text-sm">{title}</p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500 sm:text-sm dark:text-muted-foreground">{subtitle}</p>
            </div>
          ))}
        </div>
      )}

      {courses.length === 0 ? (
        <div className="rounded-card border border-border bg-card p-6 shadow-card">
          <EmptyState
            icon={<BookOpen className="w-10 h-10 text-muted-foreground dark:text-muted-foreground" />}
            title="No courses yet"
            description="Create your first course to get started!"
            action={{
              label: 'Create Course',
              href: '/admin/courses/create',
            }}
          />
        </div>
      ) : (
        <CourseList courses={courses} isAdmin={true} />
      )}
    </div>
  );
}