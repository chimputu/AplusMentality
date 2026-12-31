'use client';

import { useCallback, useState } from 'react';
import { BookOpen, Building2, GraduationCap, Hash } from 'lucide-react';
import { DataSelect } from '@/components/ui/data-select';
import { formatProgrammeLabel } from '@/lib/programmes/format-label';

export interface ProgrammeOption {
  id: string;
  name: string;
  code?: string | null;
  shortName?: string | null;
  institution?: { id: string; name: string; shortName?: string | null } | null;
  faculty?: { id?: string; name?: string | null; code?: string | null } | null;
  _count?: { courses?: number };
}

interface ProgrammeSelectProps {
  institutionId?: string;
  value?: string;
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
  showEmptyAction?: boolean;
  showSelectedDetails?: boolean;
}

export function ProgrammeSelect({
  institutionId,
  value,
  onChange,
  label = 'Programme',
  disabled,
  className,
  showEmptyAction = true,
  showSelectedDetails = true,
}: ProgrammeSelectProps) {
  const [programmes, setProgrammes] = useState<ProgrammeOption[]>([]);

  const fetchProgrammes = useCallback(async () => {
    if (!institutionId) {
      setProgrammes([]);
      return [];
    }
    const res = await fetch(`/api/institutions/${institutionId}/programmes`);
    if (!res.ok) {
      const errorBody = await res.text().catch(() => '');
      const errorMsg = `Failed to fetch programmes: HTTP ${res.status} ${res.statusText}${errorBody ? ' — ' + errorBody : ''}`;
      console.error('[ProgrammeSelect] Fetch error:', errorMsg, { status: res.status });
      throw new Error(errorMsg);
    }
    const json = await res.json();
    const data: ProgrammeOption[] = Array.isArray(json.data) ? json.data : [];
    setProgrammes(data);
    return data;
  }, [institutionId]);

  const selectedProgramme = value ? programmes.find((p) => p.id === value) : undefined;

  return (
    <div className={className}>
      <DataSelect
        value={value}
        onChange={onChange}
        label={label}
        disabled={disabled}
        prerequisiteMet={!!institutionId}
        prerequisiteMessage="Select university first"
        fetchFn={fetchProgrammes}
        dependencies={[institutionId]}
        getValue={(p: ProgrammeOption) => p.id}
        getLabel={(p: ProgrammeOption) => formatProgrammeLabel(p)}
        placeholder="Select programme"
        emptyMessage="No programmes available for this university yet."
        emptyAction={
          showEmptyAction && institutionId
            ? {
                label: 'Create programme',
                href: `/admin/programmes/new?institutionId=${institutionId}`,
              }
            : undefined
        }
        errorMessage="Couldn't load programmes."
      />

      {showSelectedDetails && selectedProgramme ? (
        <div
          aria-live="polite"
          className="mt-2 rounded-xl border border-border bg-muted/50 px-3 py-2.5 text-xs text-foreground"
        >
          <p className="flex items-start gap-1.5 font-semibold leading-snug text-foreground">
            <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="break-words">{selectedProgramme.name}</span>
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            {selectedProgramme.shortName &&
            selectedProgramme.shortName.trim().toLowerCase() !==
              selectedProgramme.name.trim().toLowerCase() ? (
              <span>Short name: {selectedProgramme.shortName}</span>
            ) : null}
            {selectedProgramme.code ? (
              <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
                <Hash className="h-3 w-3" aria-hidden="true" />
                Code: {selectedProgramme.code}
              </span>
            ) : null}
            {selectedProgramme.faculty?.name ? (
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3 w-3" aria-hidden="true" />
                {selectedProgramme.faculty.name}
              </span>
            ) : null}
            {selectedProgramme.institution?.name ? (
              <span>{selectedProgramme.institution.name}</span>
            ) : null}
            {typeof selectedProgramme._count?.courses === 'number' ? (
              <span className="inline-flex items-center gap-1">
                <BookOpen className="h-3 w-3" aria-hidden="true" />
                {selectedProgramme._count.courses}{' '}
                {selectedProgramme._count.courses === 1 ? 'course' : 'courses'}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
