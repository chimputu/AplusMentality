import { notFound, redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { assertTenantScope, TenantScopeError } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import {
  GoogleFormsResultsClient,
  type GoogleFormResponseRow,
  type StudentOption,
} from '@/components/assessment/GoogleFormsResultsClient';

export default async function AdminGoogleFormsResultsPage({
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
      formResponses: {
        orderBy: { submittedAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              clerkId: true,
              name: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!assessment || assessment.mode !== 'GOOGLE_FORM') {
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

  const enrolledStudents = assessment.course
    ? await prisma.enrollment.findMany({
        where: {
          courseId: assessment.course.id,
          status: { in: ['ACTIVE', 'CARRIED'] },
        },
        include: {
          user: {
            select: {
              clerkId: true,
              name: true,
              email: true,
            },
          },
        },
      })
    : [];

  const students: StudentOption[] = enrolledStudents.map((e) => ({
    clerkId: e.user.clerkId,
    name: e.user.name,
    email: e.user.email,
  }));

  const initialResponses: GoogleFormResponseRow[] = assessment.formResponses.map((r) => ({
    id: r.id,
    responseId: r.responseId,
    userId: r.userId,
    email: r.email,
    score: r.score,
    total: r.total,
    percentage: r.percentage,
    passed: r.passed,
    gradeLetter: r.gradeLetter,
    gradePoints: r.gradePoints,
    hasManual: r.hasManual,
    matchReason: r.matchReason,
    status: r.status,
    submittedAt: r.submittedAt.toISOString(),
    syncedAt: r.syncedAt ? r.syncedAt.toISOString() : null,
    gradedAt: r.gradedAt ? r.gradedAt.toISOString() : null,
    user: r.user
      ? {
          id: r.user.id,
          clerkId: r.user.clerkId,
          name: r.user.name,
          email: r.user.email,
        }
      : null,
  }));

  return (
    <GoogleFormsResultsClient
      backHref={`/admin/assessments/${id}`}
      assessment={{
        id: assessment.id,
        title: assessment.title,
        courseCode: assessment.course?.code ?? '',
        courseTitle: assessment.course?.title ?? '',
        formUrl: assessment.formUrl,
        googleFormId: assessment.googleFormId,
        googleFormPrefillEntryId: assessment.googleFormPrefillEntryId,
        googleFormLastSyncedAt: assessment.googleFormLastSyncedAt
          ? assessment.googleFormLastSyncedAt.toISOString()
          : null,
        maxGrade: assessment.maxGrade,
        passingScore: assessment.passingScore,
        isPublished: assessment.isPublished,
      }}
      initialResponses={initialResponses}
      students={students}
    />
  );
}
