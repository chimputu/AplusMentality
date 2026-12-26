export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-shell';
import { ApplyToTeachForm, WithdrawApplicationButton } from '@/components/tutor/CourseTeachingControls';

const STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-700',
  APPROVED: 'bg-green-100 text-green-700',
  REJECTED: 'bg-red-100 text-red-700',
  WITHDRAWN: 'bg-slate-100 text-slate-600',
};

export default async function TutorTeachingPage() {
  const { user } = await requireAuth(['TUTOR', 'LECTURER']);

  const tutor = await prisma.tutor.findFirst({
    where: { userId: user.id },
    select: { id: true, institutionId: true },
  });

  if (!tutor) {
    return (
      <div className="max-w-page mx-auto">
        <PageHeader title={<>Teach a Course</>} description={<>Your tutor profile is not set up yet.</>} className="mb-6" />
      </div>
    );
  }

  const [applications, openCourses] = await Promise.all([
    prisma.courseTeachingApplication.findMany({
      where: { tutorId: tutor.id },
      orderBy: { createdAt: 'desc' },
      include: { course: { select: { id: true, code: true, title: true } } },
    }),
    prisma.course.findMany({
      where: {
        isPublished: true,
        OR: [{ tutorId: null }],
        ...(tutor.institutionId ? { programme: { institutionId: tutor.institutionId } } : {}),
        teachingApplications: { none: { tutorId: tutor.id, status: { in: ['PENDING', 'APPROVED'] } } },
      },
      select: { id: true, code: true, title: true },
      orderBy: { code: 'asc' },
      take: 300,
    }),
  ]);

  return (
    <div className="max-w-page mx-auto space-y-6">
      <PageHeader
        title={<>Teach a Course</>}
        description={<>Apply for courses without a tutor. Once approved you take control of the course and can manage it. You can teach several courses.</>}
        className="mb-2"
      />
      <ApplyToTeachForm courses={openCourses.map((c) => ({ id: c.id, label: `${c.code} — ${c.title}` }))} />

      <div className="bg-card rounded-xl border border-border divide-y divide-border">
        {applications.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No applications yet.</p>
        ) : (
          applications.map((a) => (
            <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-foreground">{a.course.code} — {a.course.title}</p>
                {a.decisionNote && <p className="text-xs text-muted-foreground mt-0.5">Note: {a.decisionNote}</p>}
              </div>
              <div className="flex items-center gap-3">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[a.status]}`}>{a.status}</span>
                {a.status === 'PENDING' && <WithdrawApplicationButton id={a.id} />}
                {a.status === 'APPROVED' && (
                  <Link href={`/tutor/courses/${a.course.id}`} className="text-sm text-primary hover:underline">Open course</Link>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
