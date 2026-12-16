export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { Users, Calendar, BookOpen, ArrowLeft } from 'lucide-react';

export default async function LecturerEnrollmentsPage() {
  const { userId } = await requireAuth(['LECTURER']);

  let enrollmentsData: any[] = [];
  try {
    enrollmentsData = await prisma.enrollment.findMany({
      where: { course: { createdBy: userId } },
      include: {
        user: { select: { name: true, email: true } },
        course: { select: { title: true, code: true } },
      },
      orderBy: { enrolledAt: 'desc' },
    });
  } catch (err) {
    console.error('[LecturerEnrollments] Failed to fetch enrollments:', err);
  }

  const enrollments = (Array.isArray(enrollmentsData) ? enrollmentsData : []).map((e: any) => ({
    ...e,
    enrolledAt: e.enrolledAt?.toISOString() ?? new Date().toISOString(),
    user: e.user,
    course: e.course,
  }));

  // Group by course
  const groupedByCourse: Record<string, any[]> = {};
  for (const enrollment of enrollments) {
    const key = enrollment.course?.id || 'unknown';
    if (!groupedByCourse[key]) groupedByCourse[key] = [];
    groupedByCourse[key].push(enrollment);
  }

  return (
    <div className="max-w-page mx-auto">
      <div className="mb-6">
        <Link
          href="/lecturer"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-gray-300 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
        <h1 className="text-2xl font-bold text-foreground">Course Enrollments</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Students enrolled in your courses
        </p>
      </div>

      {enrollments.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <Users className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No enrollments yet
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Students enrolled in your courses will appear here
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedByCourse).map(([courseId, courseEnrollments]) => {
            const course = courseEnrollments[0]?.course;
            return (
              <div key={courseId}>
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-xs font-mono bg-muted dark:bg-gray-700 text-muted-foreground px-2 py-1 rounded">
                    {course?.code}
                  </span>
                  <h2 className="text-lg font-semibold text-foreground">
                    {course?.title}
                  </h2>
                  <span className="text-sm text-muted-foreground">
                    ({courseEnrollments.length} students)
                  </span>
                </div>
                <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-muted dark:bg-gray-700/50">
                          <th className="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                            Student
                          </th>
                          <th className="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                            Email
                          </th>
                          <th className="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                            Enrolled
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                        {courseEnrollments.map((enrollment: any) => (
                          <tr key={enrollment.id} className="hover:bg-muted dark:hover:bg-card-hover/30">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-success-bg dark:bg-success-bg rounded-full flex items-center justify-center">
                                  <Users className="w-4 h-4 text-success" />
                                </div>
                                <span className="font-medium text-foreground">
                                  {enrollment.user?.name || 'Unknown'}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm text-muted-foreground">
                              {enrollment.user?.email || '-'}
                            </td>
                            <td className="px-6 py-4 text-right text-sm text-muted-foreground">
                              <span className="flex items-center justify-end gap-1">
                                <Calendar className="w-3.5 h-3.5" />
                                {new Date(enrollment.enrolledAt).toLocaleDateString()}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
