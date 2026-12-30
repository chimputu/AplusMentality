export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import Link from 'next/link';
import { ClipboardList, PenLine } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getDashboardData } from '@/lib/dashboard/get-dashboard-data';
import DashboardHome, { DashboardSkeleton } from '@/components/dashboard/DashboardHome';

async function LecturerMarkingSection() {
  const { user } = await requireAuth(['LECTURER']);
  const tutor = await prisma.tutor.findFirst({
    where: { userId: user.id, isActive: true },
    select: { id: true },
  });

  if (!tutor) return null;

  const assessments = await prisma.assessment.findMany({
    where: {
      course: {
        tutorId: tutor.id,
        ...(user.institutionId ? { programme: { institutionId: user.institutionId } } : {}),
      },
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      title: true,
      type: true,
      course: { select: { code: true, title: true } },
    },
  });

  if (assessments.length === 0) return null;

  const assessmentIds = assessments.map((a) => a.id);
  const [totalGroups, pendingGroups] = await Promise.all([
    prisma.assessmentAttempt.groupBy({
      by: ['assessmentId'],
      where: {
        assessmentId: { in: assessmentIds },
        submittedAt: { not: null },
      },
      _count: { _all: true },
    }),
    prisma.assessmentAttempt.groupBy({
      by: ['assessmentId'],
      where: {
        assessmentId: { in: assessmentIds },
        submittedAt: { not: null },
        passed: null,
      },
      _count: { _all: true },
    }),
  ]);

  const totalById = new Map(totalGroups.map((g) => [g.assessmentId, g._count._all]));
  const pendingById = new Map(pendingGroups.map((g) => [g.assessmentId, g._count._all]));

  return (
    <section className="mx-auto w-full max-w-wide px-3 pb-6 sm:px-4 lg:px-6">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Assessments &amp; Marking</h2>
        </div>
        <div className="divide-y divide-border">
          {assessments.map((assessment) => {
            const totalCount = totalById.get(assessment.id) ?? 0;
            const pendingCount = pendingById.get(assessment.id) ?? 0;
            return (
              <div key={assessment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{assessment.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {assessment.course?.code} · {assessment.type} · {totalCount} submission
                    {totalCount === 1 ? '' : 's'}
                    {pendingCount > 0 ? ` · ${pendingCount} pending review` : ''}
                  </p>
                </div>
                <Link
                  href={`/lecturer/assessments/${assessment.id}/grading`}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
                >
                  <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                  Mark Submissions
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

async function LecturerDashboardContent() {
  const data = await getDashboardData();
  return <DashboardHome data={data} />;
}

export default function LecturerPage() {
  return (
    <>
      <Suspense fallback={<DashboardSkeleton />}>
        <LecturerDashboardContent />
      </Suspense>
      <Suspense fallback={null}>
        <LecturerMarkingSection />
      </Suspense>
    </>
  );
}
