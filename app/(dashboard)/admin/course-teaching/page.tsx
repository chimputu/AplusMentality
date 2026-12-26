export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-shell';
import { TeachingDecisionButtons } from '@/components/tutor/CourseTeachingControls';
import { formatDate } from '@/lib/date-format';

export default async function AdminCourseTeachingPage() {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);

  const where =
    role === 'ADMIN'
      ? { course: { programme: { institutionId: user.institutionId ?? '__none__' } } }
      : {};

  const [pending, recent] = await Promise.all([
    prisma.courseTeachingApplication.findMany({
      where: { ...where, status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      include: {
        tutor: { select: { fullName: true, email: true, yearsExperience: true, isVerified: true } },
        course: { select: { code: true, title: true, tutor: { select: { fullName: true } } } },
      },
      take: 100,
    }),
    prisma.courseTeachingApplication.findMany({
      where: { ...where, status: { in: ['APPROVED', 'REJECTED'] } },
      orderBy: { decidedAt: 'desc' },
      include: {
        tutor: { select: { fullName: true } },
        course: { select: { code: true, title: true } },
      },
      take: 20,
    }),
  ]);

  return (
    <div className="max-w-page mx-auto space-y-6">
      <PageHeader
        title={<>Teaching Requests</>}
        description={<>Approve tutors to take charge of a course. Decisions appear in Monitoring.</>}
        className="mb-2"
      />

      <div className="bg-card rounded-xl border border-border divide-y divide-border">
        {pending.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No pending requests.</p>
        ) : (
          pending.map((a) => (
            <div key={a.id} className="p-4 flex flex-wrap justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">{a.course.code} — {a.course.title}</p>
                <p className="text-sm text-foreground">
                  {a.tutor.fullName} <span className="text-muted-foreground">({a.tutor.email})</span>
                  {a.tutor.isVerified ? ' · Verified' : ''} · {a.tutor.yearsExperience} yrs
                </p>
                {a.message && <p className="text-xs text-muted-foreground">“{a.message}”</p>}
                {a.course.tutor && (
                  <p className="text-xs text-amber-700">Course already has tutor {a.course.tutor.fullName}; approval will be blocked.</p>
                )}
                <p className="text-xs text-muted-foreground">Applied {formatDate(a.createdAt)}</p>
              </div>
              <TeachingDecisionButtons id={a.id} />
            </div>
          ))
        )}
      </div>

      {recent.length > 0 && (
        <div className="bg-card rounded-xl border border-border p-4">
          <h2 className="text-sm font-semibold mb-2">Recent decisions</h2>
          <ul className="space-y-1 text-sm text-muted-foreground">
            {recent.map((a) => (
              <li key={a.id}>{a.status === 'APPROVED' ? 'Approved' : 'Rejected'}: {a.tutor.fullName} → {a.course.code}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
