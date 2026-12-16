'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import type { MaterialFiltersState } from './types';
import { SearchInput } from '@/components/ui/search-input';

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
    <section aria-label="Library filters" className="rounded-xl border border-border bg-white p-4 shadow-sm dark:border-border dark:bg-card">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="sm:col-span-2">
          <span className="mb-1 block text-sm font-medium text-foreground">Search materials</span>
          <SearchInput
            value={filters.q}
            onChange={(event) => onChange('q', event.target.value)}
            placeholder="Title, topic, or description"
            aria-label="Search materials"
          />
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-foreground">Type</span>
          <select
            value={filters.type}
            onChange={(event) => onChange('type', event.target.value)}
            className="min-h-11 w-full rounded-lg border border-control-border bg-white px-3 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-gray-600 dark:bg-card dark:text-gray-100"
          >
            <option value="">All types</option>
            {MATERIAL_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-foreground">Sort by</span>
          <select
            value={filters.sort}
            onChange={(event) => onChange('sort', event.target.value)}
            className="min-h-11 w-full rounded-lg border border-control-border bg-white px-3 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-gray-600 dark:bg-card dark:text-gray-100"
          >
            <option value="recent">Most recent</option>
            <option value="downloads">Most downloaded</option>
          </select>
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-foreground">Course ID</span>
          <Input className="min-h-11 w-full" value={filters.courseId} onChange={(event) => onChange('courseId', event.target.value)} maxLength={64} />
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-foreground">Programme ID</span>
          <Input className="min-h-11 w-full" value={filters.programmeId} onChange={(event) => onChange('programmeId', event.target.value)} maxLength={64} />
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-foreground">Year</span>
          <Input className="min-h-11 w-full" type="number" min={1900} max={2100} value={filters.year} onChange={(event) => onChange('year', event.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-foreground">Tag</span>
          <Input className="min-h-11 w-full" value={filters.tag} onChange={(event) => onChange('tag', event.target.value)} maxLength={48} />
        </label>
      </div>
      <div className="mt-3 flex justify-end">
        <Button variant="link" className="underline-offset-4" type="button" onClick={onClear}>
          Clear filters
        </Button>
      </div>
    </section>
  );
}