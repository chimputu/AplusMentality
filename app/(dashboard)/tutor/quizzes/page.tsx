import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getScopeContext, buildCourseResourceScopeWhere } from '@/lib/auth/scope';
import Link from 'next/link';
import { FileQuestion, Calendar, Users, Clock, Plus } from 'lucide-react';

export default async function TutorQuizzesPage() {
  await requireAuth(['TUTOR', 'LECTURER']);

  const scope = await getScopeContext();
  const where = buildCourseResourceScopeWhere(scope);

  const quizzesData = await (prisma.quiz.findMany({
      where: { isPublished: true, ...where },
      include: {
        course: {
          select: { code: true, title: true },
        },
        creator: {
          select: { name: true },
        },
        _count: {
          select: { submissions: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })).catch((err: unknown) => {
    console.error('[TutorQuizzes] Failed to fetch quizzes:', err);
    return [];
  });

  const quizzes = (Array.isArray(quizzesData) ? quizzesData : []).map((q) => ({
    ...q,
    createdAt: q.createdAt?.toISOString() ?? new Date().toISOString(),
    dueDate: q.dueDate?.toISOString() ?? new Date().toISOString(),
  }));

  return (
    <div className="max-w-page mx-auto">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <PageHeader title={<>Quizzes</>} description={<>Create and view quizzes for your courses</>} />
        <Link
          href="/tutor/quizzes/create"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create Quiz
        </Link>
      </div>

      {quizzes.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <FileQuestion className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No quizzes available
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Quizzes will appear here when they are published
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {quizzes.map((quiz) => (
            <div
              key={quiz.id}
              className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 hover:shadow-md transition"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-mono bg-muted dark:bg-gray-700 text-muted-foreground px-2 py-1 rounded">
                      {quiz.course?.code}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {quiz.course?.title}
                    </span>
                  </div>
                  <h3 className="font-semibold text-foreground">
                    {quiz.title}
                  </h3>
                  {quiz.description && (
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                      {quiz.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Self-paced
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {quiz._count?.submissions || 0} submissions
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {quiz.dueDate ? `Due: ${new Date(quiz.dueDate).toLocaleDateString()}` : 'No due date'}
                    </span>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  !quiz.dueDate || new Date(quiz.dueDate) > new Date()
                    ? 'bg-success-bg dark:bg-success-bg text-success dark:text-green-300'
                    : 'bg-destructive/10 dark:bg-destructive/10 text-red-700 dark:text-red-300'
                }`}>
                  {!quiz.dueDate || new Date(quiz.dueDate) > new Date() ? 'Open' : 'Closed'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
