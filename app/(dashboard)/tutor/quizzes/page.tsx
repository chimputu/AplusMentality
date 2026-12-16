import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getScopeContext, buildCourseResourceScopeWhere } from '@/lib/auth/scope';
import { FileQuestion, Calendar, Users, Clock } from 'lucide-react';

export default async function TutorQuizzesPage() {
  await requireAuth(['TUTOR', 'LECTURER']);

  const scope = await getScopeContext();
  const where = buildCourseResourceScopeWhere(scope);

  let quizzesData: any[] = [];
  try {
    quizzesData = await prisma.quiz.findMany({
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
    });
  } catch (err) {
    console.error('[TutorQuizzes] Failed to fetch quizzes:', err);
  }

  const quizzes = (Array.isArray(quizzesData) ? quizzesData : []).map((q: any) => ({
    ...q,
    createdAt: q.createdAt?.toISOString() ?? new Date().toISOString(),
    dueDate: q.dueDate?.toISOString() ?? new Date().toISOString(),
  }));

  return (
    <div className="max-w-page mx-auto">
      <PageHeader title={<>Quizzes</>} description={<>View published quizzes you can help students with</>} className="mb-6" />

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
          {quizzes.map((quiz: any) => (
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
                      {quiz.timeLimit || 'No'} time limit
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
