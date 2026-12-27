export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { checkCourseManageAccess } from '@/lib/auth/course-access';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { AssessmentGradingClient } from '@/components/assessment/AssessmentGradingClient';

export default async function TutorAssessmentGradingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireAuth(['TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  const { id } = await params;

  const assessment = await prisma.assessment.findUnique({
    where: { id },
    include: {
      questions: {
        orderBy: { order: 'asc' },
        select: { id: true, order: true, type: true, prompt: true, points: true },
      },
      attempts: {
        where: { submittedAt: { not: null } },
        include: {
          user: { select: { name: true, firstName: true, email: true } },
          normalizedAnswers: {
            select: {
              questionId: true,
              selectedOptionId: true,
              textAnswer: true,
              numericAnswer: true,
              pointsEarned: true,
              feedback: true,
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
      },
    },
  });

  if (!assessment) notFound();

  if (assessment.courseId) {
    const access = await checkCourseManageAccess(auth, assessment.courseId);
    if (!access.allowed) notFound();
  } else if (auth.role !== 'SUPER_ADMIN') {
    notFound();
  }

  const manualQuestions = assessment.questions.filter(
    (q) => q.type === 'ESSAY' || q.type === 'FILE_UPLOAD',
  );
  const totalMarks = assessment.questions.reduce((sum, q) => sum + q.points, 0);

  return (
    <AssessmentGradingClient
      assessmentId={assessment.id}
      assessmentTitle={assessment.title}
      backHref={assessment.courseId ? `/tutor/courses/${assessment.courseId}` : '/tutor'}
      backLabel="Back to Course"
      totalMarks={totalMarks}
      manualQuestions={manualQuestions}
      allQuestions={assessment.questions}
      initialAttempts={assessment.attempts.map((att) => ({
        id: att.id,
        attemptNumber: att.attemptNumber,
        studentName: att.user.name || att.user.firstName || att.user.email,
        studentEmail: att.user.email,
        score: att.score,
        totalPoints: att.totalPoints,
        percentage: att.percentage,
        gradeLetter: att.gradeLetter,
        gradePoints: att.gradePoints,
        passed: att.passed,
        feedback: att.feedback,
        submittedAt: att.submittedAt ? att.submittedAt.toISOString() : null,
        gradedAt: att.gradedAt ? att.gradedAt.toISOString() : null,
        answers: att.normalizedAnswers,
      }))}
    />
  );
}
