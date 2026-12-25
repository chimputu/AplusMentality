'use client';
import type { TutorApplicationFormData } from './tutor-application-wizard';
import { Input } from '@/components/ui/input';

import { useEffect, useState } from 'react';
import { fetchInstitutionsForDropdown } from '@/lib/data/dropdowns';

interface Props {
  formData: TutorApplicationFormData;
  updateField: (field: string, value: unknown) => void;
}

export default function Step2Professional({ formData, updateField }: Props) {
  const [institutions, setInstitutions] = useState<Array<{ id: string; name: string; shortName?: string | null }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInstitutionsForDropdown().then((data) => {
      setInstitutions(data);
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Institution
        </label>
        {loading ? (
          <div className="w-full px-4 py-2 rounded-lg border border-control-border dark:border-gray-600 bg-muted dark:bg-card text-muted-foreground">
            Loading...
          </div>
        ) : (
          <select
            value={formData.institutionId || ''}
            onChange={(e) => updateField('institutionId', e.target.value || null)}
            className="w-full px-4 py-2 rounded-lg border border-control-border dark:border-gray-600 bg-white dark:bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            <option value="">Select institution</option>
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.shortName && inst.shortName.toLowerCase() !== inst.name.toLowerCase()
                  ? `${inst.name} (${inst.shortName})`
                  : inst.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Years of Teaching Experience
        </label>
        <Input className="w-full" type="number" min={0} max={60} value={formData.experienceYears} onChange={(e) => updateField('experienceYears', parseInt(e.target.value) || 0)} />
      </div>
    </div>
  );
}
