import Image from 'next/image';
import { Button } from '@/components/ui/button';
export const dynamic = 'force-dynamic';

import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import { getTutors } from '@/lib/actions/tutor-directory';
import TutorCard from '@/components/TutorCard';
import { Users, Globe, School } from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';

export const metadata = {
  title: 'Find a Tutor',
  description: 'Browse and find tutors for your courses',
};

export default async function FindTutorPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string; search?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) return null;

  const params = await searchParams;
  const { scope = 'my-university', search } = params;

  // Get user's institution
  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { institutionId: true, role: true },
  });

  const filters: { institutionId?: string | null; search?: string } = {};
  if (scope === 'all') {
    filters.institutionId = null;
  } else if (user?.institutionId) {
    filters.institutionId = user.institutionId;
  }
  if (search) {
    filters.search = search;
  }

  const result = await getTutors(filters);
  const tutors = 'tutors' in result ? (result.tutors ?? []) : [];

  return (
      <div className="p-4 lg:p-6 max-w-wide mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Users className="w-6 h-6 text-primary" />
            Find a Tutor
          </h1>
          <p className="text-muted-foreground mt-1">
            Browse verified tutors for your courses. Filter by your university or view all
            available tutors.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          {/* Scope toggle (>= 44px touch targets) */}
          <div className="grid grid-cols-2 sm:flex gap-2">
            <a
              href={`/student/find-tutor?scope=my-university${search ? `&search=${encodeURIComponent(search)}` : ''}`}
              className={`inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition ${
                scope !== 'all'
                  ? 'bg-primary text-white'
                  : 'bg-muted text-muted-foreground hover:bg-accent'
              }`}
            >
              <School className="w-4 h-4 shrink-0" />
              My University
            </a>
            <a
              href={`/student/find-tutor?scope=all${search ? `&search=${encodeURIComponent(search)}` : ''}`}
              className={`inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition ${
                scope === 'all'
                  ? 'bg-primary text-white'
                  : 'bg-muted text-muted-foreground hover:bg-accent'
              }`}
            >
              <Globe className="w-4 h-4 shrink-0" />
              All Universities
            </a>
          </div>

          {/* Search */}
          <form className="flex flex-1 gap-2">
            <input
              type="hidden"
              name="scope"
              value={scope}
            />
            <div className="min-w-0 flex-1">
              <SearchInput
                type="search"
                enterKeyHint="search"
                name="search"
                defaultValue={search || ''}
                placeholder="Search tutors or courses..."
                aria-label="Search tutors or courses"
              />
            </div>
            <Button variant="default" className="shrink-0" type="submit">
              Search
            </Button>
          </form>
        </div>

        {/* Tutor Grid */}
        {tutors.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border px-6 py-12 text-center">
            <div className="mx-auto mb-4 w-44 sm:w-52 rounded-2xl bg-transparent dark:bg-white/95 dark:p-2">
              <Image
                src="/photos/findtutor.png"
                alt="Student looking for a tutor"
                width={220}
                height={220}
                className="mx-auto h-auto w-full object-contain"
              />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-1.5">No tutors found</h3>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              {scope === 'all'
                ? 'There are no verified tutors available yet. Check back soon!'
                : 'No tutors are available at your university yet. Try "All Universities" or check back later.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {tutors.map((tutor) => (
              <TutorCard key={tutor.id} tutor={tutor} />
            ))}
          </div>
        )}
      </div>
  );
}
