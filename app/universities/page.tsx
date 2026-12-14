import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { Building2 } from 'lucide-react';
import UniversitiesDirectory from './_components/universities-directory';
import type { DirectoryUniversity } from './_components/types';

export const metadata: Metadata = {
  title: 'Universities',
  description: 'Explore Zambian universities and academic institutions supported by A+ Mentality.',
};

export const dynamic = 'force-dynamic';

const institutionTypeLabels: Record<string, string> = {
  UNIVERSITY: 'University',
  POLYTECHNIC: 'Polytechnic',
  COLLEGE: 'College',
  INSTITUTE: 'Institute',
  MEDICAL_SCHOOL: 'Medical School',
  BUSINESS_SCHOOL: 'Business School',
  TECHNICAL_COLLEGE: 'Technical College',
  VOCATIONAL_SCHOOL: 'Vocational School',
};

// Query the database directly (server component). Never fetch our own API
// via a hardcoded localhost URL — that silently returned [] outside local dev.
async function getUniversities(): Promise<DirectoryUniversity[]> {
  try {
    const rows = await prisma.university.findMany({
      where: { isActive: true, archivedAt: null },
      select: {
        id: true,
        name: true,
        shortName: true,
        type: true,
        universityKind: true,
        city: true,
        province: true,
        website: true,
        imageUrl: true,
        address: true,
        latitude: true,
        longitude: true,
      },
      orderBy: { name: 'asc' },
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      shortName: row.shortName,
      type: row.type,
      kindLabel:
        row.universityKind ??
        (row.type === 'UNIVERSITY' ? 'University' : (institutionTypeLabels[row.type] ?? row.type)),
      city: row.city,
      province: row.province,
      websiteUrl: row.website
        ? row.website.startsWith('http')
          ? row.website
          : `https://${row.website}`
        : null,
      imageUrl: row.imageUrl,
      address: row.address,
      latitude: row.latitude,
      longitude: row.longitude,
    }));
  } catch (err) {
    console.error('[UniversitiesPage] Failed to fetch universities:', err);
    return [];
  }
}

export default async function UniversitiesPage() {
  const universities = await getUniversities();

  return (
    <div className="min-h-[100dvh] bg-background dark:bg-slate-950">
      <section className="px-4 pb-4 pt-14 text-center sm:pt-20">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          Zambian Universities
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-500 dark:text-slate-400">
          Access curated past papers, connect with expert tutors, and explore campuses across Zambia.
        </p>
      </section>

      <section className="px-4 pb-16">
        <div className="mx-auto max-w-7xl">
          {universities.length === 0 ? (
            <div className="py-16 text-center">
              <Building2 className="mx-auto mb-4 h-12 w-12 text-slate-300" aria-hidden="true" />
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                No universities available yet
              </h3>
              <p className="mt-2 text-slate-500 dark:text-slate-400">
                We are currently onboarding institutions. Check back soon!
              </p>
            </div>
          ) : (
            <UniversitiesDirectory universities={universities} />
          )}
        </div>
      </section>
    </div>
  );
}
