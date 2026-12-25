import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Settings, User, Mail, Phone, MapPin, GraduationCap, CheckCircle, AlertCircle } from 'lucide-react';

export default async function TutorSettingsPage() {
  const { userId, user } = await requireAuth(['TUTOR', 'LECTURER']);

  // Fetch tutor profile and application
  const dbUser = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      name: true,
      institution: {
        select: {
          shortName: true,
          name: true,
        },
      },
    },
  }).catch((err: unknown) => {
    console.error('[TutorSettings] Failed to fetch user:', err);
    return null;
  });

  const [tutorProfile, application] = dbUser
    ? await Promise.all([
        prisma.tutor.findFirst({
          where: { userId: dbUser.id },
          include: {
            specialties: {
              include: { course: true },
            },
          },
        }),
        prisma.tutorApplication.findUnique({
          where: { userId: dbUser.id },
          include: {
            offerings: {
              include: { course: true },
            },
            references: true,
          },
        }),
      ]).catch((err: unknown) => {
        console.error('[TutorSettings] Failed to fetch data:', err);
        return [null, null] as const;
      })
    : [null, null];

  const displayName = user?.firstName || user?.name || 'Tutor';
  const email = user?.email || '';
  const institutionName = user?.institution?.shortName || user?.institution?.name || null;

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title={<>Settings</>} description={<>Manage your tutor profile and account settings</>} className="mb-6" />

      {/* Profile Information */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 mb-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <User className="w-5 h-5" />
          Profile Information
        </h2>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">
                Full Name
              </label>
              <p className="text-foreground">{displayName}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">
                Email
              </label>
              <p className="text-foreground flex items-center gap-2">
                <Mail className="w-4 h-4 text-muted-foreground" />
                {email}
              </p>
            </div>
          </div>

          {institutionName && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">
                  Institution
                </label>
                <p className="text-foreground flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  {institutionName}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tutor Status */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 mb-6">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <GraduationCap className="w-5 h-5" />
          Tutor Status
        </h2>

        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 bg-muted dark:bg-card rounded-lg">
            <span className="text-sm text-muted-foreground">Verification Status</span>
            <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${
              tutorProfile?.isVerified
                ? 'bg-success-bg dark:bg-success-bg text-success dark:text-green-300'
                : 'bg-info-bg dark:bg-info-bg text-primary dark:text-blue-300'
            }`}>
              {tutorProfile?.isVerified ? (
                <>
                  <CheckCircle className="w-3 h-3" />
                  Verified
                </>
              ) : (
                <>
                  <AlertCircle className="w-3 h-3" />
                  Pending
                </>
              )}
            </span>
          </div>

          <div className="flex items-center justify-between p-3 bg-muted dark:bg-card rounded-lg">
            <span className="text-sm text-muted-foreground">Active Status</span>
            <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${
              tutorProfile?.isActive
                ? 'bg-success-bg dark:bg-success-bg text-success dark:text-green-300'
                : 'bg-muted dark:bg-card text-foreground'
            }`}>
              {tutorProfile?.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>

          <div className="flex items-center justify-between p-3 bg-muted dark:bg-card rounded-lg">
            <span className="text-sm text-muted-foreground">Application Status</span>
            <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${
              application?.status === 'APPROVED'
                ? 'bg-success-bg dark:bg-success-bg text-success dark:text-green-300'
                : application?.status === 'REJECTED'
                ? 'bg-destructive/10 dark:bg-destructive/10 text-red-700 dark:text-red-300'
                : 'bg-info-bg dark:bg-info-bg text-primary dark:text-blue-300'
            }`}>
              {application?.status || 'Not Applied'}
            </span>
          </div>
        </div>
      </div>

      {/* Specialties Summary */}
      {tutorProfile?.specialties && tutorProfile.specialties.length > 0 && (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 mb-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Specialties ({tutorProfile.specialties.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {tutorProfile.specialties.map((specialty) => (
              <span
                key={specialty.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 rounded-full text-sm"
              >
                {specialty.course?.code}: {specialty.course?.title}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Quick Links */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          Quick Links
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="/tutor/specialties"
            className="flex items-center gap-3 p-4 bg-muted dark:bg-card rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <Settings className="w-5 h-5 text-primary dark:text-primary" />
            <div>
              <p className="font-medium text-foreground text-sm">Manage Specialties</p>
              <p className="text-xs text-muted-foreground">Add or remove courses</p>
            </div>
          </a>
          <a
            href="/apply-as-tutor/status"
            className="flex items-center gap-3 p-4 bg-muted dark:bg-card rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <CheckCircle className="w-5 h-5 text-success" />
            <div>
              <p className="font-medium text-foreground text-sm">Application Status</p>
              <p className="text-xs text-muted-foreground">Check your application</p>
            </div>
          </a>
          <a
            href="/tutor/offerings"
            className="flex items-center gap-3 p-4 bg-muted dark:bg-card rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <GraduationCap className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            <div>
              <p className="font-medium text-foreground text-sm">Course Offerings</p>
              <p className="text-xs text-muted-foreground">View your offerings</p>
            </div>
          </a>
          <a
            href="/tutor/reviews"
            className="flex items-center gap-3 p-4 bg-muted dark:bg-card rounded-lg hover:bg-muted dark:hover:bg-card-hover transition"
          >
            <User className="w-5 h-5 text-yellow-600 dark:text-warning" />
            <div>
              <p className="font-medium text-foreground text-sm">Reviews</p>
              <p className="text-xs text-muted-foreground">See student feedback</p>
            </div>
          </a>
        </div>
      </div>
    </div>
  );
}
