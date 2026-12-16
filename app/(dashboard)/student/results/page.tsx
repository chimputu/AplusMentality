import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import {
  FileQuestion,
  FileCheck,
  ClipboardList,
  CheckCircle,
  Clock,
  TrendingUp,
  Award,
  Calendar,
  MessageCircle,
} from 'lucide-react';

type SubmissionType = 'quiz' | 'test' | 'assignment';

interface Submission {
  id: string;
  type: SubmissionType;
  title: string;
  description?: string | null;
  score: number | null;
  total: number | null;
  feedback?: string | null;
  status: 'PENDING' | 'GRADED' | 'RETURNED';
  submittedAt: string;
  gradedAt: string | null;
  dueDate?: string | null;
  creatorName?: string | null;
  maxScore?: number | null;
}

export default async function StudentResultsPage() {
  const { userId } = await requireAuth(['STUDENT']);

  // Fetch all submissions in parallel with error handling
  let quizSubmissions: any[] = [];
  let testSubmissions: any[] = [];
  let assignmentSubmissions: any[] = [];
  try {
    [quizSubmissions, testSubmissions, assignmentSubmissions] = await Promise.all([
      prisma.quizSubmission.findMany({
        where: { userId },
        include: {
          quiz: {
            select: {
              id: true,
              title: true,
              description: true,
              dueDate: true,
              creator: { select: { name: true } },
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
      }),
      prisma.testSubmission.findMany({
        where: { userId },
        include: {
          test: {
            select: {
              id: true,
              title: true,
              description: true,
              dueDate: true,
              maxScore: true,
              creator: { select: { name: true } },
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
      }),
      prisma.assignmentSubmission.findMany({
        where: { userId },
        include: {
          assignment: {
            select: {
              id: true,
              title: true,
              description: true,
              dueDate: true,
              maxScore: true,
              creator: { select: { name: true } },
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
      }),
    ]);
  } catch (err) {
    console.error('[StudentResults] Failed to fetch submissions:', err);
  }

  // Normalize all submissions into a unified format with null safety
  const allSubmissions: Submission[] = [
    ...(Array.isArray(quizSubmissions) ? quizSubmissions : []).map((s: any) => ({
      id: s.quiz.id,
      type: 'quiz' as SubmissionType,
      title: s.quiz.title,
      description: s.quiz.description,
      score: s.score,
      total: s.total,
      feedback: s.feedback,
      status: s.status,
      submittedAt: s.submittedAt?.toISOString() ?? new Date().toISOString(),
      gradedAt: s.gradedAt?.toISOString() || null,
      dueDate: s.quiz.dueDate?.toISOString() || null,
      creatorName: s.quiz.creator?.name || null,
    })),
    ...(Array.isArray(testSubmissions) ? testSubmissions : []).map((s: any) => ({
      id: s.test.id,
      type: 'test' as SubmissionType,
      title: s.test.title,
      description: s.test.description,
      score: s.score,
      total: s.total,
      feedback: s.feedback,
      status: s.status,
      submittedAt: s.submittedAt?.toISOString() ?? new Date().toISOString(),
      gradedAt: s.gradedAt?.toISOString() || null,
      dueDate: s.test.dueDate?.toISOString() || null,
      creatorName: s.test.creator?.name || null,
      maxScore: s.test.maxScore,
    })),
    ...(Array.isArray(assignmentSubmissions) ? assignmentSubmissions : []).map((s: any) => ({
      id: s.assignment.id,
      type: 'assignment' as SubmissionType,
      title: s.assignment.title,
      description: s.assignment.description,
      score: s.score,
      total: s.total,
      feedback: s.feedback,
      status: s.status,
      submittedAt: s.submittedAt?.toISOString() ?? new Date().toISOString(),
      gradedAt: s.gradedAt?.toISOString() || null,
      dueDate: s.assignment.dueDate?.toISOString() || null,
      creatorName: s.assignment.creator?.name || null,
      maxScore: s.assignment.maxScore,
    })),
  ];

  // Sort by most recent submission first
  allSubmissions.sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );

  // Calculate summary stats
  const gradedSubmissions = allSubmissions.filter(
    (s) => s.status === 'GRADED' || s.status === 'RETURNED'
  );
  const pendingSubmissions = allSubmissions.filter((s) => s.status === 'PENDING');

  const totalScore = gradedSubmissions.reduce(
    (sum, s) => sum + (s.score || 0),
    0
  );
  const totalPossible = gradedSubmissions.reduce(
    (sum, s) => sum + (s.total || 0),
    0
  );
  const averagePercentage =
    totalPossible > 0 ? Math.round((totalScore / totalPossible) * 100) : 0;

  // Type-specific config
  const typeConfig = {
    quiz: {
      label: 'Quiz',
      icon: FileQuestion,
      color: 'blue',
      bgColor: 'bg-info-bg dark:bg-info-bg',
      textColor: 'text-primary dark:text-primary',
      iconColor: 'text-primary dark:text-primary',
      resultPath: '/student/quizzes',
    },
    test: {
      label: 'Test',
      icon: FileCheck,
      color: 'indigo',
      bgColor: 'bg-indigo-100 dark:bg-indigo-900/30',
      textColor: 'text-indigo-700 dark:text-indigo-400',
      iconColor: 'text-indigo-600 dark:text-indigo-400',
      resultPath: '/student/tests',
    },
    assignment: {
      label: 'Assignment',
      icon: ClipboardList,
      color: 'green',
      bgColor: 'bg-success-bg dark:bg-success-bg',
      textColor: 'text-success dark:text-success',
      iconColor: 'text-success',
      resultPath: '/student/assignments',
    },
  };

  const statusConfig = {
    GRADED: {
      label: 'Graded',
      bgColor: 'bg-success-bg dark:bg-success-bg',
      textColor: 'text-success dark:text-success',
      icon: CheckCircle,
    },
    RETURNED: {
      label: 'Returned',
      bgColor: 'bg-purple-100 dark:bg-purple-900/30',
      textColor: 'text-purple-700 dark:text-purple-400',
      icon: CheckCircle,
    },
    PENDING: {
      label: 'Pending Review',
      bgColor: 'bg-warning-bg dark:bg-warning-bg',
      textColor: 'text-yellow-700 dark:text-warning',
      icon: Clock,
    },
  };

  return (
    <div className="max-w-page mx-auto">
      {/* Header */}
      <PageHeader title={<>My Results</>} description={<>View all your quiz, test, and assignment results in one place.</>} className="mb-6" />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-info-bg dark:bg-info-bg rounded-lg flex items-center justify-center">
              <FileQuestion className="w-5 h-5 text-primary dark:text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Quizzes</p>
              <p className="text-xl font-bold text-foreground">
                {quizSubmissions.length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center">
              <FileCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Tests</p>
              <p className="text-xl font-bold text-foreground">
                {testSubmissions.length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-success-bg dark:bg-success-bg rounded-lg flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-success" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Assignments</p>
              <p className="text-xl font-bold text-foreground">
                {assignmentSubmissions.length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Average</p>
              <p className="text-xl font-bold text-foreground">
                {gradedSubmissions.length > 0 ? `${averagePercentage}%` : '—'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Results List */}
      {allSubmissions.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <Award className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">
            No results yet
          </h3>
          <p className="text-muted-foreground">
            Once you submit quizzes, tests, or assignments, your results will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {allSubmissions.map((submission) => {
            const config = typeConfig[submission.type];
            const status = statusConfig[submission.status];
            const StatusIcon = status.icon;
            const TypeIcon = config.icon;
            const isGraded =
              submission.status === 'GRADED' || submission.status === 'RETURNED';
            const percentage =
              isGraded && submission.score && submission.total
                ? Math.round((submission.score / submission.total) * 100)
                : null;

            return (
              <div
                key={`${submission.type}-${submission.id}`}
                className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-5 hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col md:flex-row md:items-center gap-4">
                  {/* Type Icon & Title */}
                  <div className="flex items-center gap-4 flex-1">
                    <div
                      className={`w-12 h-12 ${config.bgColor} rounded-lg flex items-center justify-center flex-shrink-0`}
                    >
                      <TypeIcon className={`w-6 h-6 ${config.iconColor}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${config.bgColor} ${config.textColor}`}
                        >
                          {config.label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${status.bgColor} ${status.textColor}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          {status.label}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-foreground truncate">
                        {submission.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Submitted{' '}
                          {new Date(submission.submittedAt).toLocaleDateString()}
                        </span>
                        {submission.dueDate && (
                          <span className="flex items-center gap-1">
                            Due: {new Date(submission.dueDate).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Score Display */}
                  <div className="flex items-center gap-6">
                    {isGraded ? (
                      <div className="text-center">
                        <div className="text-2xl font-bold text-foreground">
                          {submission.score}
                          <span className="text-sm text-muted-foreground font-normal">
                            /{submission.total}
                          </span>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {percentage}%
                        </div>
                      </div>
                    ) : (
                      <div className="text-center">
                        <div className="text-2xl font-bold text-muted-foreground">
                          —
                        </div>
                        <div className="text-sm text-muted-foreground">Awaiting grade</div>
                      </div>
                    )}

                    {/* Actions */}
                    <Link
                      href={`${config.resultPath}/${submission.id}/result`}
                      className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition text-sm font-medium flex-shrink-0"
                    >
                      View Details
                    </Link>
                  </div>
                </div>

                {/* Feedback Preview */}
                {submission.feedback && (
                  <div className="mt-4 pt-4 border-t border-border dark:border-border">
                    <div className="flex items-start gap-2">
                      <MessageCircle className="w-4 h-4 text-primary dark:text-primary mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">
                          Feedback
                        </p>
                        <p className="text-sm text-muted-foreground dark:text-gray-300 mt-0.5 line-clamp-2">
                          {submission.feedback}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
