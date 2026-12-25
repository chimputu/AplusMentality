export const dynamic = 'force-dynamic';

import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { withRetry } from '@/lib/retry';
import Link from 'next/link';
import {
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
  ArrowLeft,
  FileText,
} from 'lucide-react';

const statusConfig: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string; label: string; description: string }> = {
  PENDING: {
    icon: Clock,
    color: 'text-yellow-500',
    label: 'Pending',
    description: 'Your application has been submitted and is waiting for review.',
  },
  UNDER_REVIEW: {
    icon: AlertCircle,
    color: 'text-primary',
    label: 'Under Review',
    description: 'An admin is currently reviewing your application.',
  },
  APPROVED: {
    icon: CheckCircle,
    color: 'text-green-500',
    label: 'Approved',
    description: 'Congratulations! Your application has been approved. You are now a verified tutor.',
  },
  REJECTED: {
    icon: XCircle,
    color: 'text-destructive',
    label: 'Rejected',
    description: 'Your application was not approved. You can re-apply after addressing the feedback.',
  },
  WITHDRAWN: {
    icon: XCircle,
    color: 'text-muted-foreground',
    label: 'Withdrawn',
    description: 'You withdrew your application. You can submit a new one anytime.',
  },
};

export default async function ApplicationStatusPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  let user;
  try {
    user = await withRetry(
      () => prisma.user.findUnique({ where: { clerkId: userId! } }),
      { attempts: 3, delayMs: 500 }
    );
  } catch (err: unknown) {
    console.error('[AppStatus] Failed to find user:', (err instanceof Error ? err.message : String(err)));
    redirect('/sign-in');
  }
  if (!user) redirect('/sign-in');
  const u = user;

  let application;
  try {
    application = await withRetry(
      () => prisma.tutorApplication.findUnique({
        where: { userId: u.id },
        include: {
          institution: { select: { id: true, name: true, shortName: true } },
        },
      }),
      { attempts: 3, delayMs: 500 }
    );
  } catch (err: unknown) {
    console.error('[AppStatus] Failed to fetch application:', (err instanceof Error ? err.message : String(err)));
    application = null;
  }

  const config = application
    ? statusConfig[application.status] || statusConfig.PENDING
    : statusConfig.PENDING;
  const Icon = config.icon;

  return (
    <div className="p-4 md:p-8 max-w-prose mx-auto">
      <Link
        href="/student"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to dashboard
      </Link>

      <h1 className="text-2xl font-bold text-foreground mb-6">
        Application Status
      </h1>

      {!application ? (
        <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-8 text-center">
          <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-foreground mb-2">
            No Application Found
          </h2>
          <p className="text-muted-foreground mb-6">
            You haven&apos;t submitted a tutor application yet.
          </p>
          <Link
            href="/apply-as-tutor"
            className="inline-flex items-center px-6 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg"
          >
            Apply Now
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Status card */}
          <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-8 text-center">
            <Icon className={`w-16 h-16 ${config.color} mx-auto mb-4`} />
            <h2 className="text-xl font-semibold text-foreground mb-2">
              {config.label}
            </h2>
            <p className="text-muted-foreground">{config.description}</p>
          </div>

          {/* Details */}
          <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6">
            <h3 className="font-semibold text-foreground mb-4">
              Application Details
            </h3>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="text-foreground font-medium">
                  {application.fullName}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="text-foreground font-medium">
                  {application.email}
                </dd>
              </div>
              {application.institution && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Institution</dt>
                  <dd className="text-foreground font-medium">
                    {application.institution.shortName || application.institution.name}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Experience</dt>
                <dd className="text-foreground font-medium">
                  {application.experienceYears} years
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Submitted</dt>
                <dd className="text-foreground font-medium">
                  {application.submittedAt.toLocaleDateString('en-GB')}
                </dd>
              </div>
              {application.reviewedAt && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Reviewed</dt>
                  <dd className="text-foreground font-medium">
                    {application.reviewedAt.toLocaleDateString('en-GB')}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Rejection reason */}
          {application.rejectionReason && application.status === 'REJECTED' && (
            <div className="bg-red-50 dark:bg-destructive/10 border border-destructive/30 dark:border-destructive/30 rounded-2xl p-6">
              <h3 className="font-semibold text-destructive dark:text-red-200 mb-2">
                Feedback
              </h3>
              <p className="text-sm text-red-700 dark:text-red-300">
                {application.rejectionReason}
              </p>
            </div>
          )}

          {/* Admin notes */}
          {application.adminNotes && (
            <div className="bg-primary-light dark:bg-info-bg border border-primary/30 dark:border-primary/30 rounded-2xl p-6">
              <h3 className="font-semibold text-primary dark:text-blue-200 mb-2">
                Admin Notes
              </h3>
              <p className="text-sm text-primary dark:text-blue-300">
                {application.adminNotes}
              </p>
            </div>
          )}

          {/* Re-apply button */}
          {(application.status === 'REJECTED' || application.status === 'WITHDRAWN') && (
            <div className="text-center">
              <Link
                href="/apply-as-tutor"
                className="inline-flex items-center px-6 py-2 bg-primary hover:bg-primary-hover text-white rounded-lg"
              >
                Submit New Application
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
