export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-shell';
import { EnrollmentManagementClient } from '@/components/admin/EnrollmentManagementClient';

export default async function AdminEnrollmentsPage() {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const institutionFilter = role === 'ADMIN' ? { institutionId: user.institutionId ?? '__none__' } : {};
  const courseInstitutionFilter =
    role === 'ADMIN' ? { programme: { institutionId: user.institutionId ?? '__none__' } } : {};

  const [courses, students, assessments, carriedEnrollments] = await Promise.all([
    prisma.course.findMany({
      where: courseInstitutionFilter,
      select: { id: true, code: true, title: true, year: true, period: true },
      orderBy: [{ code: 'asc' }],
      take: 300,
    }),
    prisma.user.findMany({
      where: { role: 'STUDENT', ...institutionFilter },
      select: { clerkId: true, name: true, email: true, year: true, period: true },
      orderBy: [{ name: 'asc' }],
      take: 300,
    }),
    prisma.assessment.findMany({
      where: { course: courseInstitutionFilter },
      select: { id: true, title: true, course: { select: { code: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
    prisma.enrollment.findMany({
      where: { status: 'CARRIED', course: courseInstitutionFilter },
      select: {
        id: true,
        notes: true,
        course: { select: { code: true, title: true } },
        user: { select: { name: true, email: true } },
      },
      orderBy: { enrolledAt: 'desc' },
      take: 200,
    }),
  ]);

  return (
    <div className="max-w-page mx-auto space-y-6">
      <PageHeader
        title={<>Enrollments, Promotions & Retakes</>}
        description={<>Manage carried courses, bulk promote students to the next year/semester, and open group retake windows.</>}
      />
      <EnrollmentManagementClient
        courses={courses}
        students={students.map((s) => ({
          clerkId: s.clerkId,
          name: s.name ?? s.email,
          email: s.email,
          year: s.year,
          period: s.period,
        }))}
        assessments={assessments.map((a) => ({
          id: a.id,
          title: a.title,
          courseCode: a.course.code,
        }))}
        carriedEnrollments={carriedEnrollments.map((e) => ({
          id: e.id,
          courseCode: e.course.code,
          courseTitle: e.course.title,
          studentName: e.user.name ?? e.user.email,
          studentEmail: e.user.email,
          notes: e.notes,
        }))}
      />
    </div>
  );
}
