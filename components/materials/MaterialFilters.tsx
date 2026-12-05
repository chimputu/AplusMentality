'use client';

import type { MaterialFiltersState } from './types';

const MATERIAL_TYPES = [
  ['PAST_PAPER', 'Past papers'],
  ['NOTES', 'Notes'],
  ['LECTURE_SLIDES', 'Lecture slides'],
  ['VIDEO', 'Videos'],
  ['AUDIO', 'Audio'],
  ['IMAGE', 'Images'],
  ['DOCUMENT', 'Documents'],
  ['EXTERNAL_LINK', 'External links'],
  ['OTHER', 'Other'],
] as const;

export default function MaterialFilters({
  filters,
  onChange,
  onClear,
}: {
  filters: MaterialFiltersState;
  onChange: (field: keyof MaterialFiltersState, value: string) => void;
  onClear: () => void;
}) {
  return (
    <section aria-label="Library filters" className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-900">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="sm:col-span-2">
          <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-gray-100">Search materials</span>
          <input
            type="search"
            value={filters.q}
            onChange={(event) => onChange('q', event.target.value)}
            placeholder="Title, topic, or description"
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          />
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-gray-100">Type</span>
          <select
            value={filters.type}
            onChange={(event) => onChange('type', event.target.value)}
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          >
            <option value="">All types</option>
            {MATERIAL_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-gray-100">Sort by</span>
          <select
            value={filters.sort}
            onChange={(event) => onChange('sort', event.target.value)}
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          >
            <option value="recent">Most recent</option>
            <option value="downloads">Most downloaded</option>
          </select>
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-gray-100">Course ID</span>
          <input
            value={filters.courseId}
            onChange={(event) => onChange('courseId', event.target.value)}
            maxLength={64}
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          />
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-gray-100">Programme ID</span>
          <input
            value={filters.programmeId}
            onChange={(event) => onChange('programmeId', event.target.value)}
            maxLength={64}
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          />
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-gray-100">Year</span>
          <input
            type="number"
            min={1900}
            max={2100}
            value={filters.year}
            onChange={(event) => onChange('year', event.target.value)}
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          />
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-gray-100">Tag</span>
          <input
            value={filters.tag}
            onChange={(event) => onChange('tag', event.target.value)}
            maxLength={48}
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          />
        </label>
      </div>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={onClear}
          className="min-h-11 rounded-lg px-3 text-sm font-medium text-blue-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-blue-300"
        >
          Clear filters
        </button>
      </div>
    </section>
  );
}