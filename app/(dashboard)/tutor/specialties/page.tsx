import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { BookOpen, Plus, Trash2, AlertCircle } from 'lucide-react';

export default async function TutorSpecialtiesPage() {
  const { userId } = await requireAuth(['TUTOR', 'LECTURER']);

  // Fetch tutor profile with specialties
  const dbUser = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { id: true },
  }).catch((err: unknown) => {
    console.error('[TutorSpecialties] Failed to fetch user:', err);
    return null;
  });
  const tutorProfile = dbUser
    ? await prisma.tutor.findFirst({
        where: { userId: dbUser.id },
        include: {
          specialties: {
            include: { course: true },
          },
        },
      }).catch((err: unknown) => {
        console.error('[TutorSpecialties] Failed to fetch tutor profile:', err);
        return null;
      })
    : null;

  if (!tutorProfile) {
    return (
      <div className="max-w-page mx-auto">
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <BookOpen className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No tutor profile found
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Your tutor profile is not yet set up.
          </p>
        </div>
      </div>
    );
  }

  const specialties = tutorProfile.specialties || [];

  // Fetch available courses that are not yet specialties
  const specialtyCourseIds = specialties.map((s) => s.courseId);
  const availableCourses = await prisma.course.findMany({
    where: {
      isPublished: true,
      NOT: {
        id: { in: specialtyCourseIds },
      },
    },
    select: {
      id: true,
      code: true,
        title: true,
        description: true,
      },
    orderBy: { title: 'asc' },
    take: 50,
  }).catch((err: unknown) => {
    console.error('[TutorSpecialties] Failed to fetch available courses:', err);
    return [];
  });

  return (
    <div className="max-w-page mx-auto">
      <PageHeader title={<>My Specialties</>} description={<>Manage the courses you offer tutoring for</>} className="mb-6" />

      {/* Current Specialties */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 mb-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          Your Specialties ({specialties.length})
        </h2>

        {specialties.length === 0 ? (
          <div className="text-center py-8">
            <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No specialties added yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Add courses below to start offering tutoring
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {specialties.map((specialty) => (
              <div
                key={specialty.id}
                className="flex items-center justify-between p-4 bg-muted dark:bg-card rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">
                      {specialty.course?.code}: {specialty.course?.title}
                    </p>
                    {specialty.course?.description && (
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        {specialty.course.description}
                      </p>
                    )}
                  </div>
                </div>
                <form action="/api/tutor/specialties" method="POST" className="flex-shrink-0">
                  <input type="hidden" name="specialtyId" value={specialty.id} />
                  <input type="hidden" name="action" value="remove" />
                  <button
                    type="submit"
                    className="p-2 text-destructive hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition"
                    title="Remove specialty"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add New Specialty */}
      {availableCourses.length > 0 && (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Add Specialty
          </h2>
          <form action="/api/tutor/specialties" method="POST" className="flex gap-3">
            <input type="hidden" name="action" value="add" />
            <select
              name="courseId"
              className="flex-1 px-4 py-2 bg-muted dark:bg-gray-700 border border-control-border dark:border-gray-600 rounded-lg focus:outline-none focus:border-primary text-sm text-foreground"
              required
            >
              <option value="">Select a course...</option>
              {availableCourses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code}: {course.title}
                </option>
              ))}
            </select>
            <Button variant="default" type="submit">
              <Plus className="w-4 h-4" />
              Add
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
