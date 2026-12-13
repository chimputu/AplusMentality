'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { addCourseToProgramme } from '@/lib/actions/programme-tree';
import { ProgrammeSelect } from '@/components/ui/selects/programme-select';
import { InstitutionSelect } from '@/components/ui/selects/institution-select';
import { DataSelect } from '@/components/ui/data-select';
import { Building2 } from 'lucide-react';

interface NewCourseFormProps {
  isSuperAdmin: boolean;
  lockedInstitutionId?: string;
  lockedInstitutionName?: string | null;
}

export default function NewCourseForm({
  isSuperAdmin,
  lockedInstitutionId,
  lockedInstitutionName,
}: NewCourseFormProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [selectedProgrammeId, setSelectedProgrammeId] = useState('');
  const [selectedLevelId, setSelectedLevelId] = useState('');
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // SUPER_ADMIN picks an institution in-form (initialised from the
  // ?institutionId= search param when present); ADMIN is always locked.
  const [selectedInstitutionId, setSelectedInstitutionId] = useState(
    () => searchParams.get('institutionId') ?? '',
  );
  const effectiveInstitutionId =
    lockedInstitutionId || selectedInstitutionId || undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await addCourseToProgramme({
        programmeId: selectedProgrammeId,
        levelId: selectedLevelId,
        periodId: selectedPeriodId || undefined,
        code,
        name,
        description: description || undefined,
      });
      router.push('/admin/courses');
    } catch (err: any) {
      setError(err.message || 'Failed to create course');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Add New Course</h1>
        <p className="text-gray-600 dark:text-muted-foreground text-sm">
          Add a course to a programme and year
        </p>
      </div>

      {/* Locked institution badge for ADMIN users */}
      {!isSuperAdmin && lockedInstitutionName && (
        <div className="mb-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
          <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
            Locked to: {lockedInstitutionName}
          </span>
        </div>
      )}

      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-6">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                step >= s
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 dark:bg-muted text-muted-foreground'
              }`}
            >
              {s}
            </div>
            <span className="text-sm text-gray-600 dark:text-muted-foreground">
              {s === 1 ? 'Programme' : s === 2 ? 'Year' : 'Details'}
            </span>
            {s < 3 && <div className="w-8 h-px bg-gray-300 dark:bg-muted" />}
          </div>
        ))}
      </div>

      <div className="bg-card rounded-xl border border-border p-6">
        {error && (
          <div className="mb-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            {isSuperAdmin && (
              <InstitutionSelect
                value={selectedInstitutionId}
                onChange={(v) => {
                  setSelectedInstitutionId(v);
                  setSelectedProgrammeId('');
                  setSelectedLevelId('');
                  setSelectedPeriodId('');
                }}
                label="University"
              />
            )}
            <ProgrammeSelect
              institutionId={effectiveInstitutionId}
              value={selectedProgrammeId}
              onChange={(v) => {
                setSelectedProgrammeId(v);
                setSelectedLevelId('');
                setSelectedPeriodId('');
              }}
            />
            <button
              onClick={() => selectedProgrammeId && setStep(2)}
              disabled={!selectedProgrammeId}
              className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-gray-700 text-white rounded-lg text-sm font-medium transition"
            >
              Next: Select Year
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <DataSelect
              value={selectedLevelId}
              onChange={(v) => {
                setSelectedLevelId(v);
                setSelectedPeriodId('');
              }}
              label="Year / Level"
              fetchFn={async () => {
                if (!selectedProgrammeId) return [];
                const res = await fetch(`/api/programmes/${selectedProgrammeId}/tree`);
                if (!res.ok) throw new Error('Failed to fetch');
                const data = await res.json();
                return data.levels || [];
              }}
              dependencies={[selectedProgrammeId]}
              getValue={(l: any) => l.id}
              getLabel={(l: any) => l.name}
              placeholder="Select a year..."
              emptyMessage="No years defined for this institution."
              errorMessage="Couldn't load years."
            />
            <DataSelect
              value={selectedPeriodId}
              onChange={setSelectedPeriodId}
              label="Period (optional)"
              fetchFn={async () => {
                if (!effectiveInstitutionId) return [];
                const res = await fetch(`/api/admin/periods?institutionId=${encodeURIComponent(effectiveInstitutionId)}`);
                if (!res.ok) throw new Error('Failed to fetch');
                const json = await res.json();
                return Array.isArray(json.data) ? json.data : [];
              }}
              dependencies={[effectiveInstitutionId, selectedProgrammeId]}
              getValue={(p: any) => p.id}
              getLabel={(p: any) => p.name}
              placeholder="No period"
              emptyMessage="No periods defined for this institution."
              errorMessage="Couldn't load periods."
            />
            <div className="flex gap-3">
              <button
                onClick={() => setStep(1)}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-border text-gray-700 dark:text-foreground rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-muted transition"
              >
                Back
              </button>
              <button
                onClick={() => selectedLevelId && setStep(3)}
                disabled={!selectedLevelId}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-gray-700 text-white rounded-lg text-sm font-medium transition"
              >
                Next: Course Details
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1">
                Course Code
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-muted text-foreground text-sm"
                placeholder="CS101"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1">
                Course Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-muted text-foreground text-sm"
                placeholder="Introduction to Computer Science"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1">
                Description (optional)
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-muted text-foreground text-sm resize-none"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-border text-gray-700 dark:text-foreground rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-muted transition"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg text-sm font-medium transition"
              >
                {loading ? 'Creating...' : 'Create Course'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
