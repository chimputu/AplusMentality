import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { MessageSquare, CheckCircle, XCircle, Clock, Users } from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';

export default async function TutorRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; search?: string }>;
}) {
  const { userId } = await requireAuth(['TUTOR', 'LECTURER']);

  // Fetch tutor profile
  let tutorProfile: { id: string; [key: string]: unknown } | null = null;
  try {
    const dbUser = await prisma.user.findUnique({
      where: { clerkId: userId },
      select: { id: true },
    });
    if (dbUser) {
      tutorProfile = await prisma.tutor.findFirst({
        where: { userId: dbUser.id },
      });
    }
  } catch (err) {
    console.error('[TutorRequests] Failed to fetch tutor profile:', err);
  }

  if (!tutorProfile) {
    return (
      <div className="max-w-page mx-auto">
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <MessageSquare className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No tutor profile found
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Your tutor profile is not yet set up. Complete your application to start receiving requests.
          </p>
          <Link
            href="/apply-as-tutor/status"
            className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition text-sm font-medium"
          >
            View Application Status
          </Link>
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const statusFilter = params.status || '';
  const searchQuery = params.search || '';

  // Build where clause
  const where: Record<string, unknown> = { tutorId: tutorProfile.id };
  if (statusFilter) {
    where.status = statusFilter;
  }

  // Fetch requests
  const requestsData = await (prisma.tutorRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
    })).catch((err: unknown) => {
    console.error('[TutorRequests] Failed to fetch requests:', err);
    return [];
  });

  // Filter by search query
  let requests = (Array.isArray(requestsData) ? requestsData : []).map((r) => ({
    ...r,
    createdAt: r.createdAt?.toISOString() ?? new Date().toISOString(),
  }));

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    requests = requests.filter(
      (r: Record<string, unknown>) =>
        String(r.studentName ?? '').toLowerCase().includes(q) ||
        String(r.courseNeeded ?? '').toLowerCase().includes(q) ||
        String(r.message ?? '').toLowerCase().includes(q)
    );
  }

  // Calculate stats
  const allRequests = (Array.isArray(requestsData) ? requestsData : []);
  const pendingCount = allRequests.filter((r: Record<string, unknown>) => r.status === 'PENDING').length;
  const acceptedCount = allRequests.filter((r: Record<string, unknown>) => r.status === 'ACCEPTED').length;
  const rejectedCount = allRequests.filter((r: Record<string, unknown>) => r.status === 'REJECTED').length;
  const completedCount = allRequests.filter((r: Record<string, unknown>) => r.status === 'COMPLETED').length;

  return (
    <div className="max-w-page mx-auto">
      <PageHeader title={<>Tutoring Requests</>} description={<>Manage student tutoring requests</>} className="mb-6" />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon={<Clock className="w-5 h-5" />} label="Pending" value={pendingCount} color="text-primary" bgColor="bg-primary-light" />
        <StatCard icon={<CheckCircle className="w-5 h-5" />} label="Accepted" value={acceptedCount} color="text-success" bgColor="bg-success-bg" />
        <StatCard icon={<XCircle className="w-5 h-5" />} label="Rejected" value={rejectedCount} color="text-destructive" bgColor="bg-destructive/10" />
        <StatCard icon={<Users className="w-5 h-5" />} label="Completed" value={completedCount} color="text-primary" bgColor="bg-primary-light" />
      </div>

      {/* Filters */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <form action="/tutor/requests" method="GET" className="flex gap-2">
              <SearchInput
                name="search"
                defaultValue={searchQuery}
                placeholder="Search by student name or course..."
                aria-label="Search requests"
                className="min-w-0 flex-1"
              />
              <select
                name="status"
                defaultValue={statusFilter}
                className="px-3 py-2 bg-muted dark:bg-gray-700 border border-control-border dark:border-gray-600 rounded-lg focus:outline-none focus:border-primary text-sm text-foreground"
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="ACCEPTED">Accepted</option>
                <option value="REJECTED">Rejected</option>
                <option value="COMPLETED">Completed</option>
              </select>
              <Button variant="default" type="submit">
                Filter
              </Button>
            </form>
          </div>
        </div>
      </div>

      {/* Requests List */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border">
        {requests.length === 0 ? (
          <div className="p-12 text-center">
            <MessageSquare className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground">
              No requests found
            </h3>
            <p className="text-muted-foreground text-sm mt-1">
              {searchQuery || statusFilter
                ? 'Try adjusting your filters'
                : 'Students will appear here when they request your help'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {requests.map((request) => (
              <div
                key={request.id}
                className="p-6 hover:bg-muted dark:hover:bg-gray-900/50 transition"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 bg-info-bg dark:bg-info-bg rounded-full flex items-center justify-center flex-shrink-0">
                      <Users className="w-5 h-5 text-primary dark:text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground">
                        {request.studentName || 'Unknown Student'}
                      </h3>
                      {request.courseNeeded && (
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Course: {request.courseNeeded}
                        </p>
                      )}
                      {request.message && (
                        <p className="text-sm text-muted-foreground dark:text-gray-300 mt-2 line-clamp-2">
                          {request.message}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-2">
                        {new Date(request.createdAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusStyle(request.status)}`}>
                    {request.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color, bgColor }: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
  bgColor: string;
}) {
  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
        </div>
        <div className={`w-10 h-10 ${bgColor} ${color} rounded-lg flex items-center justify-center`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function getStatusStyle(status: string) {
  switch (status) {
    case 'PENDING':
      return 'bg-info-bg dark:bg-info-bg text-primary dark:text-blue-300';
    case 'ACCEPTED':
      return 'bg-success-bg dark:bg-success-bg text-success dark:text-green-300';
    case 'REJECTED':
      return 'bg-destructive/10 dark:bg-destructive/10 text-red-700 dark:text-red-300';
    case 'COMPLETED':
      return 'bg-info-bg dark:bg-info-bg text-primary dark:text-blue-300';
    default:
      return 'bg-muted dark:bg-card text-foreground';
  }
}
