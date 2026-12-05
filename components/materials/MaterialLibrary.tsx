'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import MaterialCard from './MaterialCard';
import MaterialFilters from './MaterialFilters';
import { DEFAULT_MATERIAL_FILTERS, type MaterialCatalogItem, type MaterialFiltersState } from './types';

const PAGE_SIZE = 12;

function buildQuery(filters: MaterialFiltersState, page: number): string {
  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), sort: filters.sort });
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.type) params.set('type', filters.type);
  if (filters.courseId.trim()) params.set('courseId', filters.courseId.trim());
  if (filters.programmeId.trim()) params.set('programmeId', filters.programmeId.trim());
  if (filters.year) params.set('year', filters.year);
  if (filters.tag.trim()) params.set('tag', filters.tag.trim());
  return params.toString();
}

export default function MaterialLibrary() {
  const [filters, setFilters] = useState<MaterialFiltersState>(DEFAULT_MATERIAL_FILTERS);
  const [items, setItems] = useState<MaterialCatalogItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const response = await fetch(`/api/materials?${buildQuery(filters, page)}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Materials are temporarily unavailable.');
        const data = await response.json() as { items: MaterialCatalogItem[]; limit: number };
        setItems(data.items);
        setHasNextPage(data.items.length === data.limit);
      } catch (requestError) {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return;
        setError(requestError instanceof Error ? requestError.message : 'Materials are temporarily unavailable.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, filters.q ? 250 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filters, page]);

  function changeFilter(field: keyof MaterialFiltersState, value: string) {
    setPage(1);
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function clearFilters() {
    setPage(1);
    setFilters(DEFAULT_MATERIAL_FILTERS);
  }

  return (
    <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-950 dark:text-white sm:text-3xl">Learning materials</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">Browse course notes, past papers, slides, and learning media shared with you.</p>
        </div>
        <Link href="/materials/contribute" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:bg-blue-600 dark:hover:bg-blue-500">
          Contribute material
        </Link>
      </header>

      <MaterialFilters filters={filters} onChange={changeFilter} onClear={clearFilters} />

      <div aria-live="polite" aria-busy={loading}>
        {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</p>}
        {loading && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-label="Loading materials">
            {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-52 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800" />)}
          </div>
        )}
        {!loading && !error && items.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 px-5 py-12 text-center dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">No materials found</h2>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Try another search or clear some filters.</p>
          </div>
        )}
        {!loading && items.length > 0 && (
          <>
            <p className="mb-3 text-sm text-gray-600 dark:text-gray-400">Page {page}</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {items.map((material) => <MaterialCard key={material.id} material={material} />)}
            </div>
            <nav aria-label="Material pages" className="mt-6 flex items-center justify-between">
              <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))} className="min-h-11 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-gray-700 dark:text-gray-100">Previous</button>
              <button type="button" disabled={!hasNextPage || loading} onClick={() => setPage((current) => current + 1)} className="min-h-11 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-gray-700 dark:text-gray-100">Next</button>
            </nav>
          </>
        )}
      </div>
    </main>
  );
}