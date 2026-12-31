'use client';

import Link from 'next/link';
import {
  Users,
  MessageSquare,
  BookOpen,
  CheckCircle,
  Clock,
  Star,
  Settings,
  GraduationCap,
  AlertCircle,
  FileText,
  Video,
} from 'lucide-react';

interface TutorContentProps {
  displayName: string;
  tutorProfile: {
    id: string;
    userId?: string;
    isVerified?: boolean;
    isActive?: boolean;
    specialties: Array<{
      id: string;
      course?: { code?: string | null; title?: string | null } | null;
    }>;
  } | null;
  requests: Array<{
    id: string;
    status: string;
    studentName?: string;
    courseNeeded?: string | null;
    message?: string | null;
    createdAt: string | Date;
    student?: { name?: string | null; email?: string | null } | null;
    course?: { code?: string | null; title?: string | null } | null;
    sessionType?: string | null;
  }>;
  application: {
    id: string;
    status?: string;
    rejectionReason?: string | null;
  } | null;
  stats: {
    pendingRequests: number;
    acceptedRequests: number;
    totalRequests: number;
    specialtyCount: number;
    uploadedVideos: number;
    isVerified: boolean;
    isActive: boolean;
    applicationStatus: string | null;
  };
  institutionId?: string;
  institutionName: string | null;
}

export default function TutorContent({
  displayName,
  tutorProfile,
  requests,
  application,
  stats,
  institutionName,
}: TutorContentProps) {
  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-white to-blue-50/60 p-5 text-foreground shadow-sm sm:p-6 dark:border-border dark:from-card dark:via-card dark:to-slate-800/50">
        {/* Decorative glow effect */}
        <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl dark:bg-primary/15" />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium tracking-wider text-primary uppercase">Welcome back</p>
            <h1 className="mt-1 text-3xl font-bold text-foreground md:text-4xl">{displayName}!</h1>
            <p className="mt-2 text-muted-foreground">
              {institutionName ? `Teaching at ${institutionName}` : 'Manage your tutoring sessions'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {stats.isVerified && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 transition-colors dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Verified
              </span>
            )}
            {stats.isActive && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 transition-colors dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300">
                <Clock className="h-4 w-4 text-primary" />
                Active
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Application Status Banner */}
      {application && application.status === 'PENDING' && (
        <div className="bg-primary-light border border-primary/30 dark:border-primary/30 rounded-xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-primary dark:text-primary flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-primary dark:text-blue-300">
              Application Under Review
            </h3>
            <p className="text-sm text-primary dark:text-primary mt-0.5">
              Your tutor application is currently being reviewed. You&apos;ll be notified once it&apos;s approved.
            </p>
          </div>
        </div>
      )}

      {application && application.status === 'REJECTED' && (
        <div className="bg-destructive/10 border border-destructive/30 dark:border-destructive/30 rounded-xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-destructive dark:text-red-300">
              Application Rejected
            </h3>
            <p className="text-sm text-red-700 dark:text-destructive mt-0.5">
              {application.rejectionReason || 'Your tutor application was not approved. Please contact support for more information.'}
            </p>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-5">
        <StatCard
          icon={<MessageSquare className="w-5 h-5" />}
          label="Pending Requests"
          value={stats.pendingRequests}
          color="text-primary"
          bgColor="bg-primary-light"
        />
        <StatCard
          icon={<CheckCircle className="w-5 h-5" />}
          label="Accepted Sessions"
          value={stats.acceptedRequests}
          color="text-success"
          bgColor="bg-success-bg"
        />
        <StatCard
          icon={<Users className="w-5 h-5" />}
          label="Total Requests"
          value={stats.totalRequests}
          color="text-primary"
          bgColor="bg-primary-light"
        />
        <StatCard
          icon={<BookOpen className="w-5 h-5" />}
          label="Specialties"
          value={stats.specialtyCount}
          color="text-purple-600"
          bgColor="bg-purple-50 dark:bg-purple-900/20"
        />
        <StatCard
          icon={<Video className="w-5 h-5" />}
          label="Uploaded Videos"
          value={stats.uploadedVideos}
          color="text-destructive"
          bgColor="bg-destructive/10"
        />
      </div>

      {/* Quick Actions */}
      <div className="bg-card rounded-xl border border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <QuickActionCard
            icon={<MessageSquare className="w-5 h-5" />}
            title="View Requests"
            description="Manage student tutoring requests"
            href="/tutor/requests"
          />
          <QuickActionCard
            icon={<BookOpen className="w-5 h-5" />}
            title="My Specialties"
            description="Courses you offer tutoring for"
            href="/tutor/specialties"
          />
          <QuickActionCard
            icon={<Settings className="w-5 h-5" />}
            title="Profile Settings"
            description="Update your tutor profile"
            href="/tutor/settings"
          />
          <QuickActionCard
            icon={<FileText className="w-5 h-5" />}
            title="Application Status"
            description="Check your application progress"
            href="/apply-as-tutor/status"
          />
          <QuickActionCard
            icon={<Star className="w-5 h-5" />}
            title="Ratings & Reviews"
            description="See student feedback"
            href="/tutor/reviews"
          />
          <QuickActionCard
            icon={<GraduationCap className="w-5 h-5" />}
            title="My Offerings"
            description="Manage your course offerings"
            href="/tutor/offerings"
          />
          <QuickActionCard
            icon={<Video className="w-5 h-5" />}
            title="Upload Video"
            description="Add videos to your courses"
            href="/tutor/videos"
          />
        </div>
      </div>

      {/* Recent Requests */}
      <div className="bg-card rounded-xl border border-border p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground">
            Recent Requests
          </h2>
          <Link
            href="/tutor/requests"
            className="text-sm text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300"
          >
            View all
          </Link>
        </div>

        {requests.length === 0 ? (
          <div className="text-center py-8">
            <MessageSquare className="w-12 h-12 text-foreground dark:text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No tutoring requests yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Students will appear here when they request your help
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.slice(0, 5).map((request) => (
              <div
                key={request.id}
                className="flex items-center justify-between p-4 bg-muted dark:bg-background rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-info-bg dark:bg-info-bg rounded-full flex items-center justify-center">
                    <Users className="w-5 h-5 text-primary dark:text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">
                      {request.studentName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {request.courseNeeded || 'General tutoring'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${getStatusStyle(request.status)}`}>
                    {request.status}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(request.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Specialties */}
      {tutorProfile && tutorProfile.specialties.length > 0 && (
        <div className="bg-card rounded-xl border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Your Specialties
          </h2>
          <div className="flex flex-wrap gap-2">
            {tutorProfile.specialties.map((specialty) => (
              <span
                key={specialty.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 rounded-full text-sm"
              >
                <BookOpen className="w-4 h-4" />
                {specialty.course?.code}: {specialty.course?.title}
              </span>
            ))}
          </div>
        </div>
      )}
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
    <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-3 sm:p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs sm:text-sm text-muted-foreground">{label}</p>
          <p className="text-xl sm:text-2xl font-bold text-foreground mt-0.5 sm:mt-1 tabular-nums">{value}</p>
        </div>
        <div className={`w-8 h-8 sm:w-10 sm:h-10 shrink-0 ${bgColor} ${color} rounded-lg flex items-center justify-center`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function QuickActionCard({ icon, title, description, href }: {
  icon: React.ReactNode;
  title: string;
  description: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-start gap-3 p-4 bg-muted dark:bg-background rounded-lg hover:bg-muted dark:hover:bg-card transition group"
    >
      <div className="w-10 h-10 bg-info-bg dark:bg-info-bg text-primary dark:text-primary rounded-lg flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition">
        {icon}
      </div>
      <div>
        <p className="font-medium text-foreground text-sm">{title}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
      </div>
    </Link>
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
