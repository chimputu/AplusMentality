export const dynamic = 'force-dynamic';

import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import ApplicationTable from './_components/application-table';
import {
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  FileText,
  Filter,
  CalendarDays,
} from 'lucide-react';
import Link from 'next/link';

interface SearchParams {
  status?: string;
  page?: string;
}

export default async function AdminTutorApplicationsPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const user = await prisma.user.findUnique({ where: { clerkId: userId! } });
  if (!user || (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN')) {
    redirect('/unauthorized');
  }
  if (user.role === 'ADMIN' && !user.institutionId) {
    redirect('/unauthorized');
  }

  const params: SearchParams = await (searchParams || Promise.resolve({}));
  const status = params?.status || undefined;
  const page = parseInt(params?.page || '1');

  const skip = (page - 1) * 20;

  const where: Record<string, unknown> = user.role === 'ADMIN' ? { institutionId: user.institutionId } : {};
  if (status) where.status = status;

  const [total, applications] = await Promise.all([
    prisma.tutorApplication.count({ where }),
    prisma.tutorApplication.findMany({
      where,
      skip,
      take: 20,
      orderBy: { submittedAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            imageUrl: true,
            role: true,
          },
        },
        institution: { select: { id: true, name: true, shortName: true } },
      },
    }),
  ]).catch((err: unknown) => {
    console.error('[AdminTutorApplications] Failed to fetch applications:', err);
    return [0, []] as const;
  });
  const counts = await prisma.tutorApplication.groupBy({
    by: ['status'],
    where: user.role === 'ADMIN' ? { institutionId: user.institutionId } : {},
    _count: { status: true },
  }).catch((err: unknown) => {
    console.error('[AdminTutorApplications] Failed to fetch counts:', err);
    return [];
  });

  const stats = {
    PENDING: 0,
    UNDER_REVIEW: 0,
    APPROVED: 0,
    REJECTED: 0,
    total: 0,
  };
  for (const c of counts) {
    stats[c.status as keyof typeof stats] = c._count.status;
    stats.total += c._count.status;
  }

  const serializedApps = applications.map((a) => ({
    id: a.id,
    fullName: a.fullName,
    email: a.email,
    phone: a.phone,
    experienceYears: a.experienceYears,
    status: a.status,
    adminNotes: a.adminNotes,
    rejectionReason: a.rejectionReason,
    submittedAt: a.submittedAt,
    reviewedAt: a.reviewedAt ?? null,
    user: a.user,
    institution: a.institution,
  }));

  const statCards = [
    {
      label: 'Pending',
      count: stats.PENDING,
      icon: Clock,
      color: 'text-yellow-500',
      bg: 'bg-yellow-50 dark:bg-warning-bg',
      href: '?status=PENDING',
    },
    {
      label: 'Under Review',
      count: stats.UNDER_REVIEW,
      icon: AlertCircle,
      color: 'text-primary',
      bg: 'bg-primary-light dark:bg-info-bg',
      href: '?status=UNDER_REVIEW',
    },
    {
      label: 'Approved',
      count: stats.APPROVED,
      icon: CheckCircle,
      color: 'text-green-500',
      bg: 'bg-green-50 dark:bg-success-bg',
      href: '?status=APPROVED',
    },
    {
      label: 'Rejected',
      count: stats.REJECTED,
      icon: XCircle,
      color: 'text-destructive',
      bg: 'bg-red-50 dark:bg-destructive/10',
      href: '?status=REJECTED',
    },
  ];

  return (
    <div className="p-4 md:p-8">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Tutor Applications
            </h1>
            <p className="text-muted-foreground dark:text-muted-foreground mt-1">
              Review and manage tutor applications from students.
            </p>
          </div>
          <Link
            href="/admin/tutor-applications/window"
            className="inline-flex items-center gap-2 text-sm text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 font-medium transition"
          >
            <CalendarDays className="w-4 h-4" />
            Manage Windows
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4 mb-4 sm:mb-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className={`${card.bg} min-w-0 overflow-hidden rounded-lg sm:rounded-xl p-2.5 sm:p-4 border border-border hover:shadow-md transition`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xl sm:text-2xl font-bold leading-tight text-foreground tabular-nums">
                    {card.count}
                  </p>
                  <p className="truncate whitespace-nowrap text-xs sm:text-sm text-muted-foreground">
                    {card.label}
                  </p>
                </div>
                <Icon className={`w-5 h-5 sm:w-8 sm:h-8 shrink-0 ${card.color}`} />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto">
        <Filter className="w-4 h-4 text-muted-foreground" />
        <Link
          href="?"
          className={`px-3 py-1.5 rounded-full text-xs font-medium ${
            !status
              ? 'bg-gray-900 dark:bg-muted text-white dark:text-foreground'
              : 'bg-muted text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted'
          }`}
        >
          All ({stats.total})
        </Link>
        {['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'].map((s) => (
          <Link
            key={s}
            href={`?status=${s}`}
            className={`px-3 py-1.5 rounded-full text-xs font-medium ${
              status === s
                ? 'bg-gray-900 dark:bg-muted text-white dark:text-foreground'
                : 'bg-muted text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted'
            }`}
          >
            {s.replace('_', ' ')} ({(stats as never)[s] || 0})
          </Link>
        ))}
      </div>

      {/* Table */}
      <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-4">
        {serializedApps.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-muted-foreground" />
            <p>No applications found.</p>
          </div>
        ) : (
          <ApplicationTable
            applications={serializedApps}
            total={total}
          />
        )}
      </div>

      {/* Pagination */}
      {total > 20 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          {page > 1 && (
            <Link
              href={`?page=${page - 1}${status ? `&status=${status}` : ''}`}
              className="px-4 py-2 text-sm bg-muted text-muted-foreground dark:text-muted-foreground rounded-lg hover:bg-muted dark:hover:bg-muted"
            >
              Previous
            </Link>
          )}
          <span className="text-sm text-muted-foreground">
            Page {page} of {Math.ceil(total / 20)}
          </span>
          {page < Math.ceil(total / 20) && (
            <Link
              href={`?page=${page + 1}${status ? `&status=${status}` : ''}`}
              className="px-4 py-2 text-sm bg-muted text-muted-foreground dark:text-muted-foreground rounded-lg hover:bg-muted dark:hover:bg-muted"
            >
              Next
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
