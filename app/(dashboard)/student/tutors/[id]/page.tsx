import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Star } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import TutorAvatar from '@/components/tutor-avatar';
import { calculateTutoringQuote } from '@/lib/tutoring-pricing';
import { TutorRequestForm } from '@/components/tutors/TutorRequestForm';

export default async function StudentTutorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const tutor = await prisma.tutor.findFirst({
    where: { id, isActive: true, isVerified: true },
    select: {
      id: true,
      fullName: true,
      bio: true,
      avatarUrl: true,
      yearsExperience: true,
      availability: true,
      mode: true,
      isVerified: true,
      institution: { select: { name: true } },
      programme: { select: { name: true, shortName: true } },
      specialties: {
        select: {
          id: true,
          personalEnabled: true,
          groupEnabled: true,
          course: {
            select: {
              id: true,
              code: true,
              title: true,
              tutoringWorkloadLevel: true,
            },
          },
        },
      },
    },
  });

  if (!tutor) notFound();

  const requestCourses = tutor.specialties.map((s) => ({
    id: s.course.id,
    code: s.course.code,
    title: s.course.title,
    tutoringWorkloadLevel: s.course.tutoringWorkloadLevel ?? null,
  }));

  return (
    <div className="space-y-6">
      <Link
        href="/student/tutors"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="w-4 h-4" /> Back to tutors
      </Link>

      <div className="bg-card rounded-xl border border-border p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <TutorAvatar tutor={{ fullName: tutor.fullName, avatarUrl: tutor.avatarUrl }} size="lg" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              {tutor.fullName}
              {tutor.isVerified && <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {tutor.yearsExperience}yr experience
              {tutor.institution?.name ? ` · ${tutor.institution.name}` : ''}
              {tutor.programme?.name ? ` · ${tutor.programme.name}` : ''}
            </p>
            {tutor.availability && (
              <p className="text-sm text-muted-foreground mt-1">{tutor.availability}</p>
            )}
          </div>
        </div>

        {tutor.bio && (
          <p className="mt-5 text-foreground whitespace-pre-line">{tutor.bio}</p>
        )}
      </div>

      <div className="bg-card rounded-xl border border-border p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Courses &amp; Tutoring Prices</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Online, Physical, and Hybrid are all the same price. Group tutoring (2+ students) is from K100 per student per course.
        </p>
        {tutor.specialties.length === 0 ? (
          <p className="text-sm text-muted-foreground mt-2">No specialties listed yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {tutor.specialties.map((s) => {
              const quote = calculateTutoringQuote({
                sessionType: 'PERSONAL',
                workloadLevel: s.course.tutoringWorkloadLevel ?? null,
              });
              return (
                <li key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-medium text-foreground">
                      {s.course.code} — {s.course.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {[
                        s.personalEnabled ? 'Individual (1-on-1)' : null,
                        s.groupEnabled ? 'Group (2+ students, from K100/student)' : null,
                      ].filter(Boolean).join(' · ') || 'Online, Physical, or Hybrid'}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-primary whitespace-nowrap">
                    {quote.displayLabel}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="bg-card rounded-xl border border-border p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground mb-1">Request Tutoring</h2>
        <p className="text-xs text-muted-foreground mb-4">
          Your exact price for the selected course is shown below and saved with your request.
        </p>
        <TutorRequestForm
          tutorId={tutor.id}
          tutorName={tutor.fullName}
          courses={requestCourses}
        />
      </div>
    </div>
  );
}
