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
      attempts: {
        where: { submittedAt: { not: null } },
        select: { id: true, passed: true },
      },
    },
  });

  if (assessments.length === 0) return null;

  return (
    <section className="max-w-page mx-auto mt-6 bg-card rounded-xl border border-border p-6 space-y-3">
      <div className="flex items-center gap-2">
        <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
        <h2 className="text-base font-semibold text-foreground">Assessments &amp; Marking</h2>
      </div>
      <div className="divide-y divide-border">
        {assessments.map((assessment) => {
          const pendingCount = assessment.attempts.filter((a) => a.passed === null).length;
          return (
            <div key={assessment.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-medium text-foreground">{assessment.title}</p>
                <p className="text-xs text-muted-foreground">
                  {assessment.course?.code} · {assessment.type} · {assessment.attempts.length} submission
                  {assessment.attempts.length === 1 ? '' : 's'}
                  {pendingCount > 0 ? ` · ${pendingCount} pending review` : ''}
                </p>
              </div>
              <Link
                href={`/lecturer/assessments/${assessment.id}/grading`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition"
              >
                <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                Mark Submissions
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}

async function LecturerDashboardContent() {
  const data = await getDashboardData();
  return (
    <>
      <DashboardHome data={data} />
      <LecturerMarkingSection />
    </>
  );
}

export default function LecturerPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <LecturerDashboardContent />
    </Suspense>
  );
}
