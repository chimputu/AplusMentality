'use client';

import UniversityCheckboxList from './university-checkbox-list';

interface ScopeSelectorProps {
  scope: 'GLOBAL' | 'ALL' | 'SPECIFIC';
  institutionIds: string[];
  onScopeChange: (scope: 'GLOBAL' | 'ALL' | 'SPECIFIC') => void;
  onInstitutionIdsChange: (ids: string[]) => void;
}

export default function ScopeSelector({
  scope,
  institutionIds,
  onScopeChange,
  onInstitutionIdsChange,
}: ScopeSelectorProps) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-foreground mb-2">
          🎯 Target Audience
        </label>
        <p className="text-xs text-muted-foreground mb-3">
          Who should see this banner?
        </p>
        <div className="space-y-2">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="radio"
              name="scope"
              value="GLOBAL"
              checked={scope === 'GLOBAL'}
              onChange={() => onScopeChange('GLOBAL')}
              className="w-4 h-4 text-primary focus:ring-ring"
            />
            <span className="text-sm text-foreground">
              Global (everyone, including logged-out users)
            </span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="radio"
              name="scope"
              value="ALL"
              checked={scope === 'ALL'}
              onChange={() => onScopeChange('ALL')}
              className="w-4 h-4 text-primary focus:ring-ring"
            />
            <span className="text-sm text-foreground">
              All universities (logged-in users only)
            </span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="radio"
              name="scope"
              value="SPECIFIC"
              checked={scope === 'SPECIFIC'}
              onChange={() => onScopeChange('SPECIFIC')}
              className="w-4 h-4 text-primary focus:ring-ring"
            />
            <span className="text-sm text-foreground">
              Specific universities
            </span>
          </label>
        </div>
      </div>

      {scope === 'ALL' && (
        <div className="bg-primary-light border border-primary/30 dark:border-primary/30 rounded-lg px-4 py-3 text-sm text-primary dark:text-blue-300">
          This banner will be visible to all logged-in users across every institution.
        </div>
      )}

      {scope === 'SPECIFIC' && (
        <UniversityCheckboxList
          value={institutionIds}
          onChange={onInstitutionIdsChange}
        />
      )}
    </div>
  );
}
