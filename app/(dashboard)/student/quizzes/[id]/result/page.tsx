export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { getScopeContext, isResourceInScope } from '@/lib/auth/scope';
import { prisma } from '@/lib/prisma';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle, Clock, Award, FileQuestion, User, Calendar, MessageCircle } from 'lucide-react';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function StudentQuizResultsPage({ params }: PageProps) {
  const { userId } = await requireAuth(['STUDENT']);
  const { id } = await params;

  // SECURITY: Resolve user's academic scope to prevent IDOR
  const scope = await getScopeContext();

  // Fetch quiz and submission with error handling
  let quizData: any = null;
  try {
    quizData = await prisma.quiz.findUnique({
      where: { id },
      include: {
        course: { select: { programme: { select: { institutionId: true } } } },
        creator: {
          select: { name: true },
        },
        submissions: {
          where: { userId },
          include: {
            user: {
              select: { name: true },
            },
          },
        },
      },
    });
  } catch (err) {
    console.error('[StudentQuizResults] Failed to fetch quiz:', err);
  }

  if (!quizData || !quizData.isPublished) {
    notFound();
  }

  // SECURITY: Block if the quiz's course is not in the user's scope
  if (!isResourceInScope(scope, quizData.course?.programme?.institutionId ?? null)) {
    notFound();
  }

  // Convert dates to strings with null safety
  const quiz = {
    ...quizData,
    createdAt: quizData.createdAt?.toISOString() ?? new Date().toISOString(),
    dueDate: quizData.dueDate ? quizData.dueDate.toISOString() : null,
    submissions: (Array.isArray(quizData.submissions) ? quizData.submissions : []).map((s: any) => ({
      ...s,
      submittedAt: s.submittedAt?.toISOString() ?? new Date().toISOString(),
      gradedAt: s.gradedAt ? s.gradedAt.toISOString() : null,
    })),
  };

  const submission = quiz.submissions[0];

  // If no submission, redirect to the quiz page
  if (!submission) {
    redirect(`/student/quizzes/${id}`);
  }

  const isGraded = submission.status === 'GRADED';
  const isPending = submission.status === 'PENDING';
  const isReturned = submission.status === 'RETURNED';

  const scoreDisplay = isGraded || isReturned ? submission.score : '—';
  const totalDisplay = submission.total || '—';

  return (
    <div className="max-w-4xl mx-auto">
      {/* Back button */}
      <Link
        href="/student/quizzes"
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-gray-200 transition text-sm mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Quizzes
      </Link>

      {/* Quiz info */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 mb-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 rounded-full text-xs font-semibold bg-info-bg dark:bg-info-bg text-primary dark:text-primary">
                Quiz
              </span>
            </div>
            <h1 className="text-2xl font-bold text-foreground mt-2">
              {quiz.title}
            </h1>
            {quiz.description && (
              <p className="text-muted-foreground dark:text-gray-300 mt-2">{quiz.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <User className="w-4 h-4" />
                {quiz.creator?.name || 'Unknown'}
              </span>
              {quiz.dueDate && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  Due: {new Date(quiz.dueDate).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Results Card */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-6 flex items-center gap-2">
          <FileQuestion className="w-5 h-5 text-primary" />
          Your Results
        </h2>

        {/* Status Badge */}
        <div className="mb-6">
          <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
            isGraded || isReturned
              ? 'bg-success-bg text-success dark:bg-success-bg dark:text-success'
              : 'bg-warning-bg text-yellow-700 dark:bg-warning-bg dark:text-warning'
          }`}>
            {isGraded || isReturned ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <Clock className="w-4 h-4" />
            )}
            {isGraded ? 'Graded' : isReturned ? 'Returned' : 'Pending Review'}
          </div>
        </div>

        {/* Score */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-muted dark:bg-gray-700/50 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground">Score</p>
            <p className="text-2xl font-bold text-foreground">{scoreDisplay}</p>
          </div>
          <div className="bg-muted dark:bg-gray-700/50 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="text-2xl font-bold text-foreground">{totalDisplay}</p>
          </div>
          <div className="bg-muted dark:bg-gray-700/50 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground">Percentage</p>
            <p className="text-2xl font-bold text-foreground">
              {isGraded || isReturned
                ? submission.score && submission.total
                  ? Math.round((submission.score / submission.total) * 100) + '%'
                  : '—'
                : '—'}
            </p>
          </div>
          <div className="bg-muted dark:bg-gray-700/50 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground">Submitted</p>
            <p className="text-lg font-semibold text-foreground">
              {new Date(submission.submittedAt).toLocaleDateString()}
            </p>
          </div>
        </div>

        {/* Feedback */}
        {submission.feedback && (
          <div className="border-t border-border dark:border-border pt-4 mt-4">
            <div className="flex items-start gap-2">
              <MessageCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-foreground dark:text-gray-200">Feedback</p>
                <p className="text-sm text-muted-foreground dark:text-gray-300 mt-1 whitespace-pre-wrap">
                  {submission.feedback}
                </p>
                {submission.gradedAt && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Graded on: {new Date(submission.gradedAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Review Actions */}
        <div className="mt-6 pt-4 border-t border-border dark:border-border flex flex-wrap gap-3">
          <Link
            href={`/student/quizzes/${id}`}
            className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-hover transition text-sm"
          >
            Review Quiz
          </Link>
          {quiz.formUrl && (
            <a
              href={quiz.formUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300"
            >
              View Form <ArrowLeft className="w-4 h-4 rotate-180" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}