'use client';

import { useState, useTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useClerk } from '@clerk/nextjs';
import { Loader2, GraduationCap, Lock } from 'lucide-react';
import { completeOnboarding } from '@/lib/actions/user-admin';
import { InstitutionSelect } from '@/components/ui/selects/institution-select';
import { ProgrammeSelect } from '@/components/ui/selects/programme-select';
import { BranchSelect } from '@/components/ui/selects/branch-select';

interface AcademicLevel {
  id: string;
  name: string;
  order: number;
}

interface AcademicPeriod {
  id: string;
  name: string;
  order: number;
}

interface InstitutionWithDetails {
  id: string;
  name: string;
  slug: string;
  levels: AcademicLevel[];
  periods: AcademicPeriod[];
  hasBranches: boolean;
}

interface User {
  id: string;
  clerkId: string;
  email: string;
  role: string;
}

interface OnboardingFormProps {
  user: User;
  lockedInstitutionId?: string;
  lockedInstitutionName?: string;
  lockedInstitutionDetails?: InstitutionWithDetails;
}

export default function OnboardingForm({
  user,
  lockedInstitutionId,
  lockedInstitutionName,
  lockedInstitutionDetails,
}: OnboardingFormProps) {
  const router = useRouter();
  const clerk = useClerk();
  const [isPending, startTransition] = useTransition();

  const [institutionId, setInstitutionId] = useState(lockedInstitutionId || '');
  const [programmeId, setProgrammeId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [year, setYear] = useState('');
  const [period, setPeriod] = useState('');

  // Dynamic data fetched on the client
  const [levels, setLevels] = useState<AcademicLevel[]>([]);
  const [periods, setPeriods] = useState<AcademicPeriod[]>([]);
  const [hasBranches, setHasBranches] = useState(false);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isLocked = !!lockedInstitutionId;

  // Fetch university metadata (levels, periods, hasBranches) when university changes
  useEffect(() => {
    if (!institutionId) {
      return;
    }

    // If locked, use preloaded details
    if (isLocked && lockedInstitutionDetails) {
      return;
    }

    let cancelled = false;
    Promise.all([
      fetch(`/api/admin/levels?institutionId=${encodeURIComponent(institutionId)}`, { cache: 'no-store' })
        .then((r) => r.json())
        .catch(() => ({ data: [] as AcademicLevel[] })),
      fetch(`/api/admin/periods?institutionId=${encodeURIComponent(institutionId)}`, { cache: 'no-store' })
        .then((r) => r.json())
        .catch(() => ({ data: [] as AcademicPeriod[] })),
      fetch('/api/institutions/picker', { cache: 'no-store' })
        .then((r) => r.json())
        .catch(() => ({ data: [] as Array<{ id: string; hasBranches?: boolean }> })),
    ])
      .then(([levelsRes, periodsRes, institutionsRes]) => {
        if (cancelled) return;
        setLevels(Array.isArray(levelsRes.data) ? levelsRes.data : []);
        setPeriods(Array.isArray(periodsRes.data) ? periodsRes.data : []);
        const instData: Array<{ id: string; hasBranches?: boolean }> = Array.isArray(institutionsRes.data)
          ? institutionsRes.data
          : [];
        const inst = instData.find((i) => i.id === institutionId);
        setHasBranches(Boolean(inst?.hasBranches));
      })
      .finally(() => {
        if (!cancelled) setLoadingMeta(false);
      });

    return () => {
      cancelled = true;
    };
  }, [institutionId, isLocked, lockedInstitutionDetails]);

  const displayedLevels = isLocked && lockedInstitutionDetails ? (lockedInstitutionDetails.levels || []) : levels;
  const displayedPeriods = isLocked && lockedInstitutionDetails ? (lockedInstitutionDetails.periods || []) : periods;
  const displayedHasBranches = isLocked && lockedInstitutionDetails ? Boolean(lockedInstitutionDetails.hasBranches) : hasBranches;

  // When programme changes, reset branch
  const handleProgrammeChange = (value: string) => {
    setProgrammeId(value);
    setBranchId('');
  };

  // When university changes, reset all children and metadata loading state
  const handleInstitutionChange = (value: string) => {
    setInstitutionId(value);
    setProgrammeId('');
    setBranchId('');
    setYear('');
    setPeriod('');
    setLevels([]);
    setPeriods([]);
    setHasBranches(false);
    setLoadingMeta(Boolean(value));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!institutionId) {
      setErrorMessage('Please select your university before continuing.');
      return;
    }

    startTransition(async () => {
      try {
        const data: Record<string, unknown> = {
          institutionId,
        };

        if (programmeId) data.programmeId = programmeId;
        if (branchId) data.branchId = branchId;
        if (year) data.year = parseInt(year, 10);
        if (period) data.period = period;

        const result = await completeOnboarding(data);

        if (result.error) {
          setErrorMessage(result.error);
          return;
        }

        // Activate the Clerk org in the session so the middleware sees orgId
        if (result.clerkOrgId) {
          try {
            await clerk.setActive({
              organization: result.clerkOrgId,
            });
          } catch (err) {
            console.warn('[Onboarding] Failed to activate org session:', err);
          }
        }

        // Redirect based on role with ?welcome=1 so the post-auth splash shows immediately
        const role = user.role || 'STUDENT';
        const destination =
          role === 'ADMIN' || role === 'SUPER_ADMIN'
            ? '/admin?welcome=1'
            : role === 'LECTURER'
              ? '/lecturer?welcome=1'
              : role === 'TUTOR'
                ? '/tutor?welcome=1'
                : '/student?welcome=1';
        router.refresh();
        window.location.href = destination;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to complete onboarding. Please try again.';
        console.error('Onboarding error:', message);
        setErrorMessage(message);
      }
    });
  };

  return (
    <div className="bg-card rounded-2xl shadow-xl border border-border p-8">
      {errorMessage && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {errorMessage}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* University */}
        {isLocked ? (
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              University
            </label>
            <div className="w-full border border-blue-300 dark:border-blue-700 rounded-lg px-3 py-2.5 bg-primary-light text-foreground flex items-center gap-2">
              <Lock className="w-4 h-4 text-primary shrink-0" />
              <span className="font-medium">{lockedInstitutionName}</span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              This university was pre-selected by your join link and cannot be changed.
            </p>
          </div>
        ) : (
          <InstitutionSelect
            value={institutionId}
            onChange={handleInstitutionChange}
            label="University"
          />
        )}

        {/* Programme */}
        <ProgrammeSelect
          institutionId={institutionId || undefined}
          value={programmeId}
          onChange={handleProgrammeChange}
          label="Programme"
          showEmptyAction={false}
        />

        {/* Branch (only if university has branches) */}
        {displayedHasBranches && (
          <BranchSelect
            programmeId={programmeId || undefined}
            value={branchId}
            onChange={setBranchId}
            label="Branch"
          />
        )}

        {/* Year/Level — dynamic dropdown */}
        {institutionId && (
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Academic Level
            </label>
            {loadingMeta ? (
              <div className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-card text-muted-foreground text-base flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading levels...
              </div>
            ) : displayedLevels.length > 0 ? (
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-card text-foreground text-base"
              >
                <option value="">Select your level</option>
                {displayedLevels.map((level) => (
                  <option key={level.id} value={level.order}>
                    {level.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="p-3 bg-primary-light border border-primary/30 dark:border-primary/30 rounded-lg text-sm">
                <p className="text-primary dark:text-primary">
                  No academic levels defined for this university yet.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Period — dynamic dropdown */}
        {institutionId && (
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Period
            </label>
            {loadingMeta ? (
              <div className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-card text-muted-foreground text-base flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading periods...
              </div>
            ) : displayedPeriods.length > 0 ? (
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-card text-foreground text-base"
              >
                <option value="">Select your period</option>
                {displayedPeriods.map((p) => (
                  <option key={p.id} value={String(p.order)}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="p-3 bg-primary-light border border-primary/30 dark:border-primary/30 rounded-lg text-sm">
                <p className="text-primary dark:text-primary">
                  No periods defined for this university yet.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={isPending}
          className="w-full bg-primary text-white py-3 rounded-xl font-medium hover:bg-primary-hover transition disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 min-h-11"
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <GraduationCap className="w-4 h-4" />
              Complete Onboarding
            </>
          )}
        </button>
      </form>
    </div>
  );
}
