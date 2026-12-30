'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Star, ArrowRight } from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';
import Link from 'next/link';
import TutorAvatar from '@/components/tutor-avatar';

interface Tutor {
  id: string;
  fullName: string;
  bio: string | null;
  avatarUrl: string | null;
  yearsExperience: number;
  isVerified: boolean;
  university?: { code: string; name: string };
  programme?: { name: string; shortName: string | null };
  specialties: Array<{
    course: { code: string; title: string };
    personalRate: number | null;
    groupRate: number | null;
    personalEnabled: boolean;
    groupEnabled: boolean;
    currency: string;
  }>;
}

export default function StudentTutorsPage() {
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [uniFilter, setUniFilter] = useState(false);

  useEffect(() => {
    async function load() {
      const params = new URLSearchParams();
      if (search) params.set('course', search);
      const res = await fetch(`/api/student/tutors?${params}`);
      if (res.ok) {
        const data = await res.json();
        setTutors(data);
      }
      setLoading(false);
    }
    load();
  }, [search]);

  const getPriceRange = (t: Tutor) => {
    const rates = t.specialties
      .filter((s) => s.personalEnabled && s.personalRate)
      .map((s) => s.personalRate!)
      .sort((a, b) => a - b);
    if (rates.length === 0) return 'Contact for rate';
    return `${rates[0]}-${rates[rates.length - 1]} ZMW/hr`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Find Tutors</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Browse tutors specializing in your courses
        </p>
      </div>

      <div className="flex gap-3">
        <div className="flex-1">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by course code or name…"
            aria-label="Search tutors by course"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="animate-pulse bg-card rounded-xl border border-border p-5"
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gray-300 dark:bg-gray-600 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-300 dark:bg-gray-600 rounded w-1/2" />
                  <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : tutors.length === 0 ? (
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
            {search
              ? 'No tutors found matching your search. Try another course code or name.'
              : 'There are no verified tutors available yet. Check back soon!'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tutors.map((tutor) => (
            <Link
              key={tutor.id}
              href={`/student/tutors/${tutor.id}`}
              className="bg-card rounded-xl border border-border p-5 shadow-sm hover:shadow-md transition group"
            >
              <div className="flex items-start gap-3">
                <TutorAvatar
                  tutor={{ fullName: tutor.fullName, avatarUrl: tutor.avatarUrl }}
                  size="md"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-semibold text-foreground truncate">
                      {tutor.fullName}
                    </h3>
                    {tutor.isVerified && <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500 flex-shrink-0" />}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {tutor.yearsExperience}yr experience
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1">
                {tutor.specialties.slice(0, 3).map((s, i) => (
                  <span
                    key={i}
                    className="inline-block px-2 py-0.5 text-xs bg-primary-light dark:bg-info-bg text-primary dark:text-blue-300 rounded"
                  >
                    {s.course.code}
                  </span>
                ))}
                {tutor.specialties.length > 3 && (
                  <span className="text-xs text-muted-foreground">+{tutor.specialties.length - 3}</span>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm font-medium text-success">
                  {getPriceRange(tutor)}
                </span>
                <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
