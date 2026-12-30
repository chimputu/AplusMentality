import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { GraduationCap, BookOpen, Clock, Users } from 'lucide-react';

export default async function TutorOfferingsPage() {
  const { userId } = await requireAuth(['TUTOR', 'LECTURER']);

  // Fetch tutor profile and application with offerings
  const dbUser = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { id: true },
  }).catch((err: unknown) => {
    console.error('[TutorOfferings] Failed to fetch user:', err);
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
          },
        }),
      ]).catch((err: unknown) => {
        console.error('[TutorOfferings] Failed to fetch data:', err);
        return [null, null] as const;
      })
    : [null, null];

  if (!tutorProfile && !application) {
    return (
      <div className="max-w-page mx-auto">
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <GraduationCap className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            No offerings found
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            Complete your tutor application to start managing course offerings.
          </p>
        </div>
      </div>
    );
  }

  const offerings = application?.offerings || [];
  const specialties = tutorProfile?.specialties || [];

  return (
    <div className="max-w-page mx-auto">
      <PageHeader title={<>My Offerings</>} description={<>Manage your course offerings and tutoring availability</>} className="mb-6" />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 mb-6">
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Course Offerings</p>
              <p className="text-2xl font-bold text-foreground mt-1">{offerings.length}</p>
            </div>
            <div className="w-10 h-10 bg-primary-light text-primary rounded-lg flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Specialties</p>
              <p className="text-2xl font-bold text-foreground mt-1">{specialties.length}</p>
            </div>
            <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-lg flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              <p className="text-sm font-bold text-foreground mt-1">
                {application?.status || 'N/A'}
              </p>
            </div>
            <div className="w-10 h-10 bg-success-bg text-success rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Offerings List */}
      <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6 mb-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">
          Course Offerings
        </h2>

        {offerings.length === 0 ? (
          <div className="text-center py-8">
            <GraduationCap className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No course offerings yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Your course offerings from your application will appear here
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {offerings.map((offering) => (
              <div
                key={offering.id}
                className="p-4 bg-muted dark:bg-card rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-info-bg dark:bg-info-bg rounded-lg flex items-center justify-center">
                    <BookOpen className="w-5 h-5 text-primary dark:text-primary" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-foreground">
                      {offering.course?.code}: {offering.course?.title}
                    </p>
                    {offering.description && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {offering.description}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                  {offering.priceZMW > 0 && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      K{offering.priceZMW}
                    </span>
                  )}
                  {offering.durationMinutes > 0 && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {offering.durationMinutes} min
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Specialties */}
      {specialties.length > 0 && (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">
            Your Specialties
          </h2>
          <div className="flex flex-wrap gap-2">
            {specialties.map((specialty) => (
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
