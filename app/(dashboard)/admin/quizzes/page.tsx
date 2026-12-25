export const dynamic = 'force-dynamic';

// app/(dashboard)/admin/quizzes/page.tsx
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { Plus, FileQuestion, ExternalLink, Calendar, Users, Eye } from 'lucide-react';
import DeleteButton from '@/components/DeleteButton';
import { formatDate } from '@/lib/date-format';
import { PageHeader } from '@/components/ui/page-shell';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export default async function AdminQuizzesPage() {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const quizzesData = await (prisma.quiz.findMany({
      include: {
        creator: {
          select: { name: true, email: true },
        },
        submissions: {
          select: {
            id: true,
            score: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })).catch((err: unknown) => {
    console.error('[AdminQuizzes] Failed to fetch quizzes:', err);
    return [];
  });

  const quizzes = (Array.isArray(quizzesData) ? quizzesData : []).map((q) => ({
    ...q,
    createdAt: q.createdAt?.toISOString() ?? new Date().toISOString(),
    updatedAt: q.updatedAt?.toISOString() ?? new Date().toISOString(),
    dueDate: q.dueDate ? q.dueDate.toISOString() : null,
  }));

  return (
    <div className="max-w-page mx-auto">
      <PageHeader
        title="Quizzes"
        description="Manage all quizzes (Google Forms)"
        className="mb-6"
        actions={
          quizzes.length > 0 ? (
            <Link href="/admin/quizzes/create" className={cn(buttonVariants())}>
              <Plus /> Create Quiz
            </Link>
          ) : undefined
        }
      />

      {quizzes.length === 0 ? (
        <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-12 text-center">
          <FileQuestion className="w-16 h-16 text-gray-300 dark:text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No quizzes yet
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Create your first quiz using Google Forms.
          </p>
          <Link
            href="/admin/quizzes/create"
            className="inline-block mt-4 bg-primary text-white px-6 py-2 rounded-lg hover:bg-primary-hover transition"
          >
            Create Quiz
          </Link>
        </div>
      ) : (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted dark:bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">
                    Title
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">
                    Due Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">
                    Submissions
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-gray-700">
                {quizzes.map((quiz) => {
                  const totalSubs = quiz.submissions.length;
                  const gradedSubs = quiz.submissions.filter(
                    (s: { status: string }) => s.status === 'GRADED'
                  ).length;
                  const pendingSubs = totalSubs - gradedSubs;

                  return (
                    <tr
                      key={quiz.id}
                      className="hover:bg-muted transition"
                    >
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-foreground">
                            {quiz.title}
                          </p>
                          {quiz.description && (
                            <p className="text-sm text-muted-foreground line-clamp-1">
                              {quiz.description}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        {quiz.dueDate ? (
                          <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {formatDate(quiz.dueDate)}
                          </div>
                        ) : (
                          'No due date'
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1 text-sm">
                          <div className="flex items-center gap-1 text-muted-foreground dark:text-muted-foreground">
                            <Users className="w-4 h-4" />
                            <span className="font-medium">{totalSubs}</span>
                            <span className="text-xs text-muted-foreground">total</span>
                          </div>
                          {totalSubs > 0 && (
                            <div className="flex gap-3 text-xs">
                              <span className="text-success">
                                {gradedSubs} graded
                              </span>
                              {pendingSubs > 0 && (
                                <span className="text-yellow-600 dark:text-warning">
                                  {pendingSubs} pending
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-3 items-center">
                          <Link
                            href={`/admin/quizzes/${quiz.id}/submissions`}
                            className="inline-flex items-center gap-1 text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 text-sm font-medium"
                          >
                            <Eye className="w-4 h-4" />
                            Submissions
                          </Link>
                          <span className="text-gray-300 dark:text-muted-foreground">|</span>
                          <Link
                            href={`/admin/quizzes/${quiz.id}`}
                            className="text-muted-foreground hover:text-gray-800 dark:text-muted-foreground dark:hover:text-gray-200 text-sm"
                          >
                            Edit
                          </Link>
                          {quiz.formUrl && (
                            <a
                              href={quiz.formUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-muted-foreground hover:text-muted-foreground dark:text-muted-foreground dark:hover:text-gray-300"
                              title="Open linked form"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          <DeleteButton
                            apiUrl={`/api/quizzes/${quiz.id}`}
                            itemName={quiz.title}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}