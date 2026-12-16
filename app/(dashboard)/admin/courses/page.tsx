export const dynamic = 'force-dynamic';

import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { BookOpen } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import CourseList from '@/components/CourseList';

export default async function AdminCoursesPage() {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);

  let coursesData: any[] = [];
  try {
    const where: any = {};
    // Tenant isolation: ADMIN can only see courses in their own institution
    if (role === 'ADMIN' && user.institutionId) {
      where.programme = { institutionId: user.institutionId };
    }
    coursesData = await prisma.course.findMany({
      where,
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
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  } catch (err) {
    console.error('[AdminCourses] Failed to fetch courses:', err);
  }

  const courses = (Array.isArray(coursesData) ? coursesData : []).map((c) => ({
    ...c,
    createdAt: c.createdAt?.toISOString() ?? new Date().toISOString(),
    // Display fields for the unified course card (institution code + instructor).
    institutionLabel:
      c.programme?.institution?.shortName || c.programme?.institution?.name || c.category || 'General',
    instructorName: c.tutor?.fullName || c.creator?.name || c.creator?.firstName || null,
    instructorImage: c.tutor?.avatarUrl || c.creator?.imageUrl || null,
  }));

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

      {courses.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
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