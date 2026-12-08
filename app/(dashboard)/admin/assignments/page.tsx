// app/(dashboard)/admin/assignments/page.tsx
import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { Plus, ClipboardList, ExternalLink, Calendar, Users, Eye } from 'lucide-react';
import DeleteButton from '@/components/DeleteButton';
import { formatDate } from '@/lib/date-format';

export const dynamic = 'force-dynamic';

export default async function AdminAssignmentsPage() {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  let assignmentsData: any[] = [];
  try {
    assignmentsData = await prisma.assignment.findMany({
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
    });
  } catch (err) {
    console.error('[AdminAssignments] Failed to fetch assignments:', err);
  }

  const assignments = (Array.isArray(assignmentsData) ? assignmentsData : []).map((a) => ({
    ...a,
    createdAt: a.createdAt?.toISOString() ?? new Date().toISOString(),
    updatedAt: a.updatedAt?.toISOString() ?? new Date().toISOString(),
    dueDate: a.dueDate ? a.dueDate.toISOString() : null,
  }));

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Assignments</h1>
          <p className="text-gray-600 dark:text-muted-foreground text-sm">
            Manage all assignments (Google Forms)
          </p>
        </div>
        {assignments.length > 0 && (
          <Link
            href="/admin/assignments/create"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Create Assignment
          </Link>
        )}
      </div>

      {assignments.length === 0 ? (
        <div className="bg-card rounded-2xl shadow-sm border border-gray-100 dark:border-border p-12 text-center">
          <ClipboardList className="w-16 h-16 text-gray-300 dark:text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-800 dark:text-foreground">
            No assignments yet
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Create your first assignment using Google Forms.
          </p>
          <Link
            href="/admin/assignments/create"
            className="inline-block mt-4 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition"
          >
            Create Assignment
          </Link>
        </div>
      ) : (
        <div className="bg-card rounded-xl shadow-sm border border-gray-100 dark:border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Title</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Max Score</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Due Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Submissions</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {assignments.map((assignment) => {
                  const totalSubs = assignment.submissions.length;
                  const gradedSubs = assignment.submissions.filter(
                    (s: any) => s.status === 'GRADED'
                  ).length;
                  const pendingSubs = totalSubs - gradedSubs;

                  return (
                    <tr
                      key={assignment.id}
                      className="hover:bg-muted transition"
                    >
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-medium text-gray-800 dark:text-foreground">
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
                          <div className="flex items-center gap-1 text-gray-600 dark:text-muted-foreground">
                            <Users className="w-4 h-4" />
                            <span className="font-medium">{totalSubs}</span>
                            <span className="text-xs text-gray-400">total</span>
                          </div>
                          {totalSubs > 0 && (
                            <div className="flex gap-3 text-xs">
                              <span className="text-green-600 dark:text-green-400">
                                {gradedSubs} graded
                              </span>
                              {pendingSubs > 0 && (
                                <span className="text-yellow-600 dark:text-yellow-400">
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
                            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 text-sm font-medium"
                          >
                            <Eye className="w-4 h-4" />
                            Submissions
                          </Link>
                          <span className="text-gray-300 dark:text-muted-foreground">|</span>
                          <Link
                            href={`/admin/assignments/${assignment.id}`}
                            className="text-gray-600 hover:text-gray-800 dark:text-muted-foreground dark:hover:text-gray-200 text-sm"
                          >
                            Edit
                          </Link>
                          {assignment.formUrl && (
                            <a
                              href={assignment.formUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-gray-400 hover:text-gray-600 dark:text-muted-foreground dark:hover:text-gray-300"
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