export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { Calendar } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-shell';
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { TutorSessionsManager } from '@/components/tutor/TutorSessionsManager';

export default async function TutorSessionsPage() {
  const { user } = await requireAuth(['TUTOR', 'LECTURER']);

  const tutorProfile = await prisma.tutor.findFirst({
    where: { userId: user.id },
    select: { id: true, institutionId: true },
  });

  if (!tutorProfile) {
    return (
      <div className="max-w-page mx-auto">
        <div className="bg-card rounded-xl shadow-sm border border-border p-12 text-center">
          <Calendar className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">No tutor profile found</h3>
          <p className="text-muted-foreground text-sm mt-1">
            Complete your tutor application to start scheduling sessions.
          </p>
          <Link
            href="/apply-as-tutor/status"
            className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition text-sm font-medium"
          >
            View Application Status
          </Link>
        </div>
      </div>
    );
  }

  const [rawSessions, rawAcceptedRequests, courses] = await Promise.all([
    prisma.tutorSession.findMany({
      where: { tutorId: tutorProfile.id },
      include: {
        course: { select: { id: true, code: true, title: true } },
        student: { select: { id: true, name: true, email: true } },
        request: { select: { id: true, studentName: true, studentEmail: true, courseNeeded: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    }),
    prisma.tutorRequest.findMany({
      where: {
        tutorId: tutorProfile.id,
        status: 'ACCEPTED',
        session: null,
      },
      select: {
        id: true,
        studentName: true,
        courseNeeded: true,
        courseId: true,
        preferredAt: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 20,
    }),
    prisma.course.findMany({
      where: tutorProfile.institutionId
        ? { programme: { institutionId: tutorProfile.institutionId } }
        : {},
      select: { id: true, code: true, title: true },
      orderBy: { code: 'asc' },
      take: 100,
    }),
  ]);

  const sessions = rawSessions.map((s) => ({
    ...s,
    scheduledAt: s.scheduledAt.toISOString(),
  }));

  return (
    <div className="max-w-page mx-auto">
      <PageHeader
        title={<>Tutoring Sessions</>}
        description={<>Schedule live lessons, share meeting links, and track session notes</>}
        className="mb-6"
      />
      <TutorSessionsManager
        sessions={sessions}
        acceptedRequests={rawAcceptedRequests}
        courses={courses}
      />
    </div>
  );
}
