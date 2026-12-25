'use client';
import { Button } from '@/components/ui/button';

import { useState, useEffect } from 'react';
import { CheckSquare, Square, AlertCircle, RefreshCw } from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';

interface Institution {
  id: string;
  name: string;
  shortName?: string | null;
  type: string;
}

interface UniversityCheckboxListProps {
  value: string[];
  onChange: (selected: string[]) => void;
}

const typeIcons: Record<string, string> = {
  UNIVERSITY: '🎓',
  COLLEGE: '🏛️',
  POLYTECHNIC: '🔬',
  INSTITUTE: '🏛️',
  MEDICAL_SCHOOL: '⚕️',
  BUSINESS_SCHOOL: '💼',
  TECHNICAL_COLLEGE: '🔧',
  VOCATIONAL_SCHOOL: '🛠️',
};

export default function UniversityCheckboxList({ value, onChange }: UniversityCheckboxListProps) {
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadInstitutions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/institutions/picker');
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setInstitutions(data.institutions || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load institutions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/institutions/picker')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch');
        return res.json() as Promise<{ institutions?: Institution[] }>;
      })
      .then((data) => {
        if (active) setInstitutions(data.institutions || []);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : 'Failed to load institutions');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = institutions.filter((inst) =>
    inst.name.toLowerCase().includes(search.toLowerCase()) ||
    (inst.shortName && inst.shortName.toLowerCase().includes(search.toLowerCase()))
  );

  const toggleInstitution = (id: string) => {
    if (value.includes(id)) {
      onChange(value.filter((v) => v !== id));
    } else {
      onChange([...value, id]);
    }
  };

  const selectAll = () => {
    onChange(institutions.map((i) => i.id));
  };

  const deselectAll = () => {
    onChange([]);
  };

  const selectedCount = value.length;
  const totalCount = institutions.length;

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <div className="w-4 h-4 border-2 border-control-border dark:border-gray-600 border-t-blue-500 rounded-full animate-spin" />
        Loading institutions...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-destructive/10 border border-destructive/30 dark:border-destructive/30 rounded-lg text-sm">
        <div className="flex items-center gap-2 text-destructive mb-2">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
        <Button variant="outline" size="sm" className="gap-1" type="button" onClick={loadInstitutions}>
          <RefreshCw className="h-3 w-3" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Search + Actions */}
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search universities..."
            aria-label="Search universities"
          />
        </div>
        <Button variant="ghost" size="sm" type="button" onClick={selectAll}>
          Select all
        </Button>
        <Button variant="ghost" size="sm" type="button" onClick={deselectAll}>
          Deselect all
        </Button>
      </div>

      {/* Checkbox list */}
      <div className="max-h-60 overflow-y-auto rounded-control border border-control-border divide-y divide-gray-100 dark:divide-gray-700">
        {filtered.length === 0 ? (
          <div className="px-4 py-6 text-center text-sm text-muted-foreground">
            No institutions found
          </div>
        ) : (
          filtered.map((inst) => {
            const checked = value.includes(inst.id);
            const icon = typeIcons[inst.type] || '🏫';
            return (
              <button
                key={inst.id}
                type="button"
                onClick={() => toggleInstitution(inst.id)}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-muted dark:hover:bg-card-hover/50 transition"
              >
                {checked ? (
                  <CheckSquare className="w-4 h-4 text-primary flex-shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                )}
                <span className="text-sm">{icon}</span>
                <span className="text-sm text-foreground flex-1">
                  {inst.name}
                  {inst.shortName && (
                    <span className="text-muted-foreground ml-1">({inst.shortName})</span>
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* Counter */}
      <div className="text-xs text-muted-foreground">
        ✅ {selectedCount} of {totalCount} universities selected
      </div>
    </div>
  );
}
