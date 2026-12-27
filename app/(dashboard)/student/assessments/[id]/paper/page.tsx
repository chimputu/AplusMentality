import { notFound, redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/auth';
import { getStudentCourseEnrollment } from '@/lib/auth/enrollment';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import {
  StudentPaperClient,
  type StudentPaperSubmission,
} from '@/components/assessment/StudentPaperClient';

export default async function StudentPaperAssessmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await getAuthUser(['STUDENT']);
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
        where: { userId: auth.userId },
        orderBy: { attemptNumber: 'desc' },
        include: {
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

  if (!assessment || assessment.mode !== 'UPLOADED_PAPER' || !assessment.isPublished) {
    notFound();
  }

  try {
    assertTenantScope(auth.user, assessment.course?.programme?.institutionId ?? null);
  } catch (err) {
    if (err instanceof TenantScopeError) notFound();
    throw err;
  }

  if (assessment.course?.id) {
    const enrollment = await getStudentCourseEnrollment(auth.userId, assessment.course.id);
    if (!enrollment) {
      notFound();
    }
  }

  const initialSubmissions: StudentPaperSubmission[] = assessment.paperSubmissions.map((s) => ({
    id: s.id,
    attemptNumber: s.attemptNumber,
    status: s.status,
    score: s.status === 'RELEASED' ? s.score : null,
    total: s.total,
    percentage: s.status === 'RELEASED' ? s.percentage : null,
    passed: s.status === 'RELEASED' ? s.passed : null,
    gradeLetter: s.status === 'RELEASED' ? s.gradeLetter : null,
    gradePoints: s.status === 'RELEASED' ? s.gradePoints : null,
    feedback: s.status === 'RELEASED' ? s.feedback : null,
    submittedAt: s.submittedAt.toISOString(),
    releasedAt: s.releasedAt ? s.releasedAt.toISOString() : null,
    files: s.files.map((f) => ({
      ...f,
      uploadedAt: f.uploadedAt.toISOString(),
    })),
  }));

  return (
    <StudentPaperClient
      assessment={{
        id: assessment.id,
        title: assessment.title,
        description: assessment.description,
        courseCode: assessment.course?.code ?? '',
        courseTitle: assessment.course?.title ?? '',
        maxGrade: assessment.maxGrade,
        passingScore: assessment.passingScore,
        paperFileName: assessment.paperFileName,
        allowedFileTypes: assessment.allowedFileTypes,
        maxFileSizeMb: assessment.maxFileSizeMb,
      }}
      initialSubmissions={initialSubmissions}
    />
  );
}
