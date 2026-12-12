'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  ExternalLink,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';
import { cn } from '@/lib/utils';
import type { DirectoryUniversity } from './types';

const UniversitiesMap = dynamic(() => import('./universities-map'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-sm text-slate-500 dark:bg-slate-900 dark:text-slate-400">
      Loading map…
    </div>
  ),
});

const ALL_CITIES = 'All Universities';
const FEATURED_CITY_ORDER = ['Lusaka', 'Kitwe', 'Kabwe'];

export default function UniversitiesDirectory({
  universities,
}: {
  universities: DirectoryUniversity[];
}) {
  const [search, setSearch] = useState('');
  const [city, setCity] = useState<string>(ALL_CITIES);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'cards' | 'map'>('cards');
  const [resetKey, setResetKey] = useState(0);

  const cities = useMemo(() => {
    const present = new Set<string>();
    for (const uni of universities) {
      if (uni.city) present.add(uni.city);
    }
    const featured = FEATURED_CITY_ORDER.filter((name) => present.has(name));
    const rest = [...present].filter((name) => !FEATURED_CITY_ORDER.includes(name)).sort();
    return [ALL_CITIES, ...featured, ...rest];
  }, [universities]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return universities.filter((uni) => {
      if (city !== ALL_CITIES && uni.city !== city) return false;
      if (!query) return true;
      const haystack = [uni.name, uni.shortName ?? '', uni.city ?? '', uni.province ?? '']
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [universities, search, city]);

  const pinned = useMemo(
    () => filtered.filter((uni) => uni.latitude != null && uni.longitude != null),
    [filtered],
  );

  const selected = universities.find((uni) => uni.id === selectedId) ?? null;

  const handleSelectFromCard = (id: string) => {
    setSelectedId(id);
    setMobileView('map');
  };

  const mapNode = (
    <div className="relative h-full w-full">
      <UniversitiesMap
        universities={pinned}
        selectedId={selectedId}
        onSelect={setSelectedId}
        resetKey={resetKey}
      />
      <button
        type="button"
        onClick={() => {
          setSelectedId(null);
          setResetKey((value) => value + 1);
        }}
        className="absolute right-3 top-3 z-[1000] inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Reset View
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Search + city pills */}
      <div className="space-y-4">
        <div className="mx-auto w-full max-w-xl">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            placeholder="Search universities, cities, or codes..."
            aria-label="Search universities, cities, or codes"
          />
        </div>
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Filter by city">
          {cities.map((name) => {
            const active = city === name;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={active}
                onClick={() => setCity(name)}
                className={cn(
                  'min-h-10 rounded-full border px-4 text-sm font-medium transition',
                  active
                    ? 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
                )}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile toggle */}
      <div className="flex justify-center lg:hidden">
        <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900" role="group" aria-label="View mode">
          {(
            [
              { value: 'cards', label: 'Cards' },
              { value: 'map', label: 'Map' },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={mobileView === option.value}
              onClick={() => setMobileView(option.value)}
              className={cn(
                'min-h-10 rounded-lg px-5 text-sm font-medium transition',
                mobileView === option.value
                  ? 'bg-blue-500 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <Building2 className="mx-auto mb-4 h-12 w-12 text-slate-300" aria-hidden="true" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            No universities match your search
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try a different name, code, or city.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCity(ALL_CITIES);
            }}
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-blue-500 px-4 text-sm font-semibold text-white transition hover:bg-blue-600"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Cards column */}
          <div
            className={cn(
              'gap-5 sm:grid-cols-2 lg:col-span-7',
              mobileView === 'map' ? 'hidden lg:grid' : 'grid',
            )}
          >
            {filtered.map((uni) => {
              const isSelected = uni.id === selectedId;
              return (
                <article
                  key={uni.id}
                  onClick={() => setSelectedId(uni.id)}
                  className={cn(
                    'cursor-pointer overflow-hidden rounded-2xl border bg-white shadow-sm transition dark:bg-slate-900',
                    isSelected
                      ? 'border-blue-400 ring-2 ring-blue-100 dark:ring-blue-950'
                      : 'border-slate-200 hover:border-blue-300 dark:border-slate-800',
                  )}
                >
                  <div className="relative">
                    {uni.imageUrl ? (
                      <Image
                        src={uni.imageUrl}
                        alt={`${uni.name} campus`}
                        width={800}
                        height={500}
                        className="aspect-[16/10] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[16/10] w-full items-center justify-center bg-gradient-to-br from-blue-100 via-slate-100 to-blue-50 dark:from-blue-950 dark:via-slate-900 dark:to-slate-800">
                        <Building2 className="h-14 w-14 text-blue-300 dark:text-blue-800" aria-hidden="true" />
                      </div>
                    )}
                    {uni.shortName && (
                      <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-bold tracking-wide text-slate-800 shadow-sm">
                        {uni.shortName}
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-slate-900 dark:text-slate-50">{uni.name}</h3>
                    <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{uni.kindLabel}</p>
                    {uni.city && (
                      <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                        <MapPin className="h-4 w-4 shrink-0 text-blue-500" aria-hidden="true" />
                        {uni.city}
                        {uni.province && uni.province !== uni.city ? `, ${uni.province}` : ''}
                      </p>
                    )}
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={(event) => {
                          event.stopPropagation();
                          handleSelectFromCard(uni.id);
                        }}
                        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-blue-600 transition hover:text-blue-500 dark:text-blue-400"
                      >
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        Show on Map
                      </button>
                      {uni.websiteUrl && (
                        <a
                          href={uni.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Visit ${uni.name} official website`}
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-blue-600 transition hover:text-blue-500 dark:text-blue-400"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          Website
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Map column */}
          <div
            className={cn(
              'lg:col-span-5',
              mobileView === 'cards' ? 'hidden lg:block' : 'block',
            )}
          >
            <div className="h-[70vh] min-h-[500px] w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)] dark:border-slate-800">
              {mapNode}
            </div>
            {selected && (
              <p className="sr-only" aria-live="polite">
                Showing {selected.name} on the map
              </p>
            )}
          </div>
        </div>
      )}

      {/* CTA */}
      <section className="pb-4 pt-2 text-center">
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            Don&apos;t see your institution?
          </h3>
          <p className="mt-2 text-slate-500 dark:text-slate-400">
            We are actively expanding our network. Sign up to get notified when your university joins.
          </p>
          <Link
            href="/sign-up"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-blue-500 px-6 text-sm font-semibold text-white transition hover:bg-blue-600"
          >
            Sign up now
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
