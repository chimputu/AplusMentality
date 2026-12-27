import { notFound, redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import {
  PaperMarkingClient,
  type PaperSubmissionRow,
} from '@/components/assessment/PaperMarkingClient';

export default async function AdminPaperMarkingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN', 'LECTURER', 'TUTOR']);
  if (!auth) {
    redirect('/sign-in');
  }

  const { id } = await params;

  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: {
      course: {
        select: {
          id: true,
          code: true,
          title: true,
          programme: { select: { institutionId: true } },
        },
      },
      paperSubmissions: {
        orderBy: [{ submittedAt: 'desc' }],
        include: {
          user: { select: { clerkId: true, name: true, email: true } },
          files: {
            orderBy: { uploadedAt: 'asc' },
            select: {
              id: true,
              fileName: true,
              mimeType: true,
              sizeBytes: true,
              scanState: true,
              uploadedAt: true,
            },
          },
        },
      },
    },
  });

  if (!assessment || assessment.mode !== 'UPLOADED_PAPER') {
    notFound();
  }

  try {
    if (assessment.course) {
      assertTenantScope(auth.user, assessment.course.programme?.institutionId ?? null);
      const access = await checkCourseManageAccess(auth, assessment.course.id);
      if (!access.allowed) {
        notFound();
      }
    } else if (auth.role !== 'SUPER_ADMIN') {
      notFound();
    }
  } catch (err) {
    if (err instanceof TenantScopeError) {
      notFound();
    }
    throw err;
  }

  const initialSubmissions: PaperSubmissionRow[] = assessment.paperSubmissions.map((s) => ({
    id: s.id,
    attemptNumber: s.attemptNumber,
    status: s.status,
    score: s.score,
    total: s.total,
    percentage: s.percentage,
    passed: s.passed,
    gradeLetter: s.gradeLetter,
    gradePoints: s.gradePoints,
    feedback: s.feedback,
    markedBy: s.markedBy,
    markedAt: s.markedAt ? s.markedAt.toISOString() : null,
    releasedAt: s.releasedAt ? s.releasedAt.toISOString() : null,
    submittedAt: s.submittedAt.toISOString(),
    user: s.user,
    files: s.files.map((f) => ({
      ...f,
      uploadedAt: f.uploadedAt.toISOString(),
    })),
  }));

  return (
    <PaperMarkingClient
      backHref={`/admin/assessments/${id}`}
      assessment={{
        id: assessment.id,
        title: assessment.title,
        courseCode: assessment.course?.code ?? '',
        courseTitle: assessment.course?.title ?? '',
        maxGrade: assessment.maxGrade,
        passingScore: assessment.passingScore,
        passMarkOverride: assessment.passMarkOverride,
        paperFileName: assessment.paperFileName,
      }}
      initialSubmissions={initialSubmissions}
    />
  );
}
