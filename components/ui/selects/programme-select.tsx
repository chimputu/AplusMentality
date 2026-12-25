'use client';

import { DataSelect } from '@/components/ui/data-select';

interface ProgrammeSelectProps {
  institutionId?: string;
  value?: string;
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
  showEmptyAction?: boolean;
}

export function ProgrammeSelect({
  institutionId,
  value,
  onChange,
  label = 'Programme',
  disabled,
  className,
  showEmptyAction = true,
}: ProgrammeSelectProps) {
  return (
    <DataSelect
      value={value}
      onChange={onChange}
      label={label}
      disabled={disabled}
      className={className}
      prerequisiteMet={!!institutionId}
      prerequisiteMessage="Select university first"
      fetchFn={async () => {
        if (!institutionId) return [];
        const res = await fetch(`/api/institutions/${institutionId}/programmes`);
        if (!res.ok) {
          const errorBody = await res.text().catch(() => '');
          const errorMsg = `Failed to fetch programmes: HTTP ${res.status} ${res.statusText}${errorBody ? ' — ' + errorBody : ''}`;
          console.error('[ProgrammeSelect] Fetch error:', errorMsg, { status: res.status });
          throw new Error(errorMsg);
        }
        const json = await res.json();
        const data = json.data;
        return Array.isArray(data) ? data : [];
      }}
      dependencies={[institutionId]}
      getValue={(p: { id: string; name: string; code?: string | null; shortName?: string | null }) => p.id}
      getLabel={(p: { id: string; name: string; code?: string | null; shortName?: string | null; faculty?: { name?: string | null } | null }) => {
        const faculty = p.faculty ? ` — ${p.faculty.name}` : '';
        return `${p.name} (${p.code})${faculty}`;
      }}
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
  );
}
