export const dynamic = 'force-dynamic';

// Embed page for external assessments (Google Forms, MS Forms, etc.)
// Shows 404 for NATIVE assessments, full-height iframe for external
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { getStudentCourseEnrollment } from '@/lib/auth/enrollment';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import Link from 'next/link';
import { ArrowLeft, ExternalLink } from 'lucide-react';

export default async function EmbedPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  const { id } = await params;

  const assessment = await prisma.assessment.findUnique({
    where: { id },
    select: {
      id: true,
      courseId: true,
      title: true,
      mode: true,
      embedUrl: true,
      formUrl: true,
      isPublished: true,
      liveStatus: true,
      course: { select: { programme: { select: { institutionId: true } } } },
    },
  });

  if (!assessment) notFound();

  // Native assessments should not use the embed page
  if (assessment.mode === 'NATIVE') {
    notFound();
  }

  // SECURITY: Enforce institution + ACTIVE/CARRIED enrollment for students,
  // and tenant/course access for staff.
  if (auth.role === 'STUDENT') {
    const courseInstitutionId = assessment.course?.programme?.institutionId ?? null;
    if (!auth.user.institutionId || courseInstitutionId !== auth.user.institutionId || !assessment.courseId) {
      notFound();
    }
    const enrollment = await getStudentCourseEnrollment(auth.userId, assessment.courseId);
    if (!enrollment) notFound();
  } else if (assessment.courseId) {
    const access = await checkCourseManageAccess(auth, assessment.courseId);
    if (!access.allowed) notFound();
  } else if (auth.role !== 'SUPER_ADMIN') {
    notFound();
  }

  // Check if assessment is accessible
  if (!assessment.isPublished || assessment.liveStatus !== 'OPEN') {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-muted dark:bg-card">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Assessment Not Available
          </h1>
          <p className="text-muted-foreground mb-4">
            This assessment is not currently available.
          </p>
          <Link
            href="/student/assessments"
            className="text-primary hover:underline inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" /> Back to assessments
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Header */}
      <div className="bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/student/assessments"
            className="p-2 rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-foreground">
              {assessment.title}
            </h1>
            <p className="text-xs text-muted-foreground">
              External assessment — you will be redirected to complete it
            </p>
          </div>
        </div>
        {assessment.formUrl && (
          <a
            href={assessment.formUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary dark:text-primary border border-primary/30 dark:border-primary/30 rounded-lg hover:bg-primary-light dark:hover:bg-blue-900/20 transition"
          >
            <ExternalLink className="w-4 h-4" />
            Open in new tab
          </a>
        )}
      </div>

      {/* Embed iframe */}
      {assessment.embedUrl ? (
        <iframe
          src={assessment.embedUrl}
          className="flex-1 w-full border-0"
          title={assessment.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : assessment.formUrl ? (
        <div className="flex-1 flex items-center justify-center bg-muted dark:bg-card">
          <div className="text-center max-w-md">
            <div className="text-6xl mb-4">📝</div>
            <h2 className="text-xl font-semibold text-foreground mb-2">
              External Assessment
            </h2>
            <p className="text-muted-foreground mb-6">
              This assessment is hosted externally. Click the button below to open it.
            </p>
            <a
              href={assessment.formUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary-hover transition font-medium"
            >
              <ExternalLink className="w-5 h-5" />
              Start Assessment
            </a>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center bg-muted dark:bg-card">
          <div className="text-center">
            <p className="text-muted-foreground">
              No embed URL configured for this assessment.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
