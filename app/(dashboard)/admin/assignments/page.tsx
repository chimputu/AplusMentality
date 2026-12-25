// app/(dashboard)/admin/assignments/page.tsx
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { Plus, ClipboardList, ExternalLink, Calendar, Users, Eye } from 'lucide-react';
import DeleteButton from '@/components/DeleteButton';
import { PageHeader } from '@/components/ui/page-shell';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatDate } from '@/lib/date-format';

export const dynamic = 'force-dynamic';

export default async function AdminAssignmentsPage() {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const assignmentsData = await (prisma.assignment.findMany({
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
    console.error('[AdminAssignments] Failed to fetch assignments:', err);
    return [];
  });

  const assignments = (Array.isArray(assignmentsData) ? assignmentsData : []).map((a) => ({
    ...a,
    createdAt: a.createdAt?.toISOString() ?? new Date().toISOString(),
    updatedAt: a.updatedAt?.toISOString() ?? new Date().toISOString(),
    dueDate: a.dueDate ? a.dueDate.toISOString() : null,
  }));

  return (
    <div className="max-w-page mx-auto">
      <PageHeader
        title="Assignments"
        description="Manage all assignments (Google Forms)"
        className="mb-6"
        actions={
          assignments.length > 0 ? (
            <Link href="/admin/assignments/create" className={cn(buttonVariants())}>
              <Plus /> Create Assignment
            </Link>
          ) : undefined
        }
      />

      {assignments.length === 0 ? (
        <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-12 text-center">
          <ClipboardList className="w-16 h-16 text-gray-300 dark:text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No assignments yet
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Create your first assignment using Google Forms.
          </p>
          <Link
            href="/admin/assignments/create"
            className="inline-block mt-4 bg-primary text-white px-6 py-2 rounded-lg hover:bg-primary-hover transition"
          >
            Create Assignment
          </Link>
        </div>
      ) : (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted dark:bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Title</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Max Score</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Due Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Submissions</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-gray-700">
                {assignments.map((assignment) => {
                  const totalSubs = assignment.submissions.length;
                  const gradedSubs = assignment.submissions.filter(
                    (s: { status: string }) => s.status === 'GRADED'
                  ).length;
                  const pendingSubs = totalSubs - gradedSubs;

                  return (
                    <tr
                      key={assignment.id}
                      className="hover:bg-muted transition"
                    >
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-foreground">
                            {assignment.title}
                          </p>
                          {assignment.description && (
                            <p className="text-sm text-muted-foreground line-clamp-1">
                              {assignment.description}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        {assignment.maxScore || 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        {assignment.dueDate ? (
                          <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {formatDate(assignment.dueDate)}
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
                            href={`/admin/assignments/${assignment.id}/submissions`}
                            className="inline-flex items-center gap-1 text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 text-sm font-medium"
                          >
                            <Eye className="w-4 h-4" />
                            Submissions
                          </Link>
                          <span className="text-gray-300 dark:text-muted-foreground">|</span>
                          <Link
                            href={`/admin/assignments/${assignment.id}`}
                            className="text-muted-foreground hover:text-gray-800 dark:text-muted-foreground dark:hover:text-gray-200 text-sm"
                          >
                            Edit
                          </Link>
                          {assignment.formUrl && (
                            <a
                              href={assignment.formUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-muted-foreground hover:text-muted-foreground dark:text-muted-foreground dark:hover:text-gray-300"
                              title="Open linked form"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          <DeleteButton
                            apiUrl={`/api/assignments/${assignment.id}`}
                            itemName={assignment.title}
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