import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Star } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import TutorAvatar from '@/components/tutor-avatar';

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
          personalRate: true,
          groupEnabled: true,
          groupRate: true,
          groupMinSize: true,
          groupMaxSize: true,
          currency: true,
          course: { select: { id: true, code: true, title: true } },
        },
      },
    },
  });

  if (!tutor) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/student/tutors"
        className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-100"
      >
        <ArrowLeft className="w-4 h-4" /> Back to tutors
      </Link>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <TutorAvatar tutor={{ fullName: tutor.fullName, avatarUrl: tutor.avatarUrl }} size="lg" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              {tutor.fullName}
              {tutor.isVerified && <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {tutor.yearsExperience}yr experience
              {tutor.institution?.name ? ` · ${tutor.institution.name}` : ''}
              {tutor.programme?.name ? ` · ${tutor.programme.shortName ?? tutor.programme.name}` : ''}
            </p>
            {tutor.availability && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{tutor.availability}</p>
            )}
          </div>
        </div>

        {tutor.bio && (
          <p className="mt-5 text-gray-700 dark:text-gray-300 whitespace-pre-line">{tutor.bio}</p>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Specialties</h2>
        {tutor.specialties.length === 0 ? (
          <p className="text-sm text-gray-500 mt-2">No specialties listed yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-700">
            {tutor.specialties.map((s) => (
              <li key={s.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium text-gray-900 dark:text-gray-100">
                    {s.course.code} — {s.course.title}
                  </p>
                  <p className="text-xs text-gray-500">
                    {[
                      s.personalEnabled ? 'Personal sessions' : null,
                      s.groupEnabled ? 'Group sessions' : null,
                    ].filter(Boolean).join(' · ') || 'Contact for session types'}
                  </p>
                </div>
                <span className="text-sm font-medium text-green-600 dark:text-green-400 whitespace-nowrap">
                  {s.personalEnabled && s.personalRate != null
                    ? `${s.personalRate.toString()} ${s.currency}/hr`
                    : 'Contact for rate'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
