import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getScopeContext, buildCourseResourceScopeWhere } from '@/lib/auth/scope';
import { FileText, Calendar, Users, BookOpen } from 'lucide-react';

export default async function TutorPastPapersPage() {
  await requireAuth(['TUTOR', 'LECTURER']);

  const scope = await getScopeContext();
  const where = buildCourseResourceScopeWhere(scope);

  let papersData: any[] = [];
  try {
    papersData = await prisma.pastPaper.findMany({
      where,
      include: {
        course: {
          select: { code: true, title: true },
        },
        creator: {
          select: { name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  } catch (err) {
    console.error('[TutorPastPapers] Failed to fetch past papers:', err);
  }

  const papers = (Array.isArray(papersData) ? papersData : []).map((p: any) => ({
    ...p,
    createdAt: p.createdAt?.toISOString() ?? new Date().toISOString(),
  }));

  return (
    <div className="max-w-page mx-auto">
      <PageHeader title={<>Past Papers</>} description={<>View published past papers you can use for tutoring</>} className="mb-6" />

      {papers.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No past papers available
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Past papers will appear here when they are published
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {papers.map((paper: any) => (
            <div
              key={paper.id}
              className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 hover:shadow-md transition"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-lg flex items-center justify-center flex-shrink-0">
                  <FileText className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {paper.course && (
                      <>
                        <span className="text-xs font-mono bg-muted dark:bg-gray-700 text-muted-foreground px-2 py-1 rounded">
                          {paper.course.code}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {paper.course.title}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-semibold text-foreground line-clamp-1">
                    {paper.title}
                  </h3>
                  {paper.description && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {paper.description}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {paper.creator?.name || 'Unknown'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(paper.createdAt).toLocaleDateString()}
                    </span>
                    {paper.semester && (
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        {paper.semester}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
