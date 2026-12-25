'use client';

import { DataSelect } from '@/components/ui/data-select';

interface StudentSelectProps {
  institutionId?: string;
  value?: string;
  onChange: (value: string) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function StudentSelect({
  institutionId,
  value,
  onChange,
  label = 'Student',
  disabled,
  className,
}: StudentSelectProps) {
  return (
    <DataSelect
      value={value}
      onChange={onChange}
      label={label}
      disabled={disabled}
      className={className}
      prerequisiteMet={!!institutionId}
      prerequisiteMessage="Select institution first"
      fetchFn={async () => {
        if (!institutionId) return [];
        const res = await fetch(`/api/admin/students?institutionId=${institutionId}`);
        if (!res.ok) throw new Error('Failed to fetch');
        const json = await res.json();
        const data = json.data;
        return Array.isArray(data) ? data : [];
      }}
      dependencies={[institutionId]}
      getValue={(s: { id: string; firstName?: string | null; lastName?: string | null; email?: string | null }) => s.id}
      getLabel={(s: { id: string; firstName?: string | null; lastName?: string | null; email?: string | null }) => `${s.firstName} ${s.lastName} (${s.email})`}
      placeholder="Select student"
      emptyMessage="No students for this institution."
      errorMessage="Couldn't load students."
    />
  );
}
