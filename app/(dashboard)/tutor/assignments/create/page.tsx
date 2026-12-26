export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-shell';
import { TutorAssessmentForm } from '@/components/tutor/TutorAssessmentForm';

interface PageProps {
  searchParams: Promise<{ courseId?: string }>;
}

export default async function TutorCreateAssignmentPage({ searchParams }: PageProps) {
  const { user } = await requireAuth(['TUTOR', 'LECTURER']);
  const { courseId } = await searchParams;

  const tutor = await prisma.tutor.findFirst({
    where: { userId: user.id, isActive: true },
    select: { id: true },
  });

  const courses = tutor
    ? await prisma.course.findMany({
        where: {
          tutorId: tutor.id,
          ...(user.institutionId ? { programme: { institutionId: user.institutionId } } : {}),
        },
        select: { id: true, code: true, title: true },
        orderBy: { code: 'asc' },
      })
    : [];

  return (
    <div className="max-w-narrow mx-auto space-y-6">
      <Link
        href="/tutor/assignments"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Assignments
      </Link>

      <PageHeader
        title={<>Create Assignment</>}
        description={<>Publish a new assignment for one of the courses you teach.</>}
        className="mb-2"
      />

      <TutorAssessmentForm kind="assignment" courses={courses} defaultCourseId={courseId} />
    </div>
  );
}
