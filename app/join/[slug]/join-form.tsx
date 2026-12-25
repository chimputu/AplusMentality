'use client';
import { Button } from '@/components/ui/button';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, GraduationCap, CheckCircle } from 'lucide-react';
import { joinUniversity } from '@/lib/actions/user-admin';

interface Branch {
  id: string;
  name: string;
}

interface Faculty {
  id: string;
  name: string;
  code: string;
}

interface Programme {
  id: string;
  name: string;
  code: string | null;
  facultyId: string | null;
  faculty: Faculty | null;
  branches: Branch[];
}

interface AcademicLevel {
  id: string;
  name: string;
  order: number;
}

interface JoinFormProps {
  slug: string;
  orgName: string;
  programmes: Programme[];
  levels?: AcademicLevel[];
  hasBranches?: boolean;
}

export default function JoinForm({ slug, orgName, programmes, levels, hasBranches }: JoinFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [programmeId, setProgrammeId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [year, setYear] = useState('');
  const [period, setPeriod] = useState('');

  const selectedProgramme = programmes.find((p) => p.id === programmeId);
  const programmeBranches = selectedProgramme?.branches || [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    startTransition(async () => {
      try {
        const result = await joinUniversity({
          slug,
          programmeId: programmeId || undefined,
          year: year ? parseInt(year) : undefined,
          period: period || undefined,
          branchId: branchId || undefined,
        });

        if (result.error) {
          setError(result.error);
          return;
        }

        setSuccess(true);
        setTimeout(() => {
          router.refresh();
          window.location.href = '/student';
        }, 1500);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to join. Please try again.');
      }
    });
  };

  if (success) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="bg-card rounded-2xl shadow-xl border border-border p-8 max-w-md w-full text-center">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-foreground mb-2">
            Welcome to {orgName}!
          </h2>
          <p className="text-muted-foreground mb-4">
            You have been successfully enrolled. Redirecting to your dashboard...
          </p>
          <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="bg-card rounded-2xl shadow-xl border border-border p-8 max-w-lg w-full">
        <div className="text-center mb-8">
          <GraduationCap className="w-12 h-12 text-primary mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-foreground">
            Join {orgName}
          </h1>
          <p className="text-muted-foreground mt-2">
            Complete your details to access your student dashboard.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-3 bg-destructive/10 border border-destructive/30 dark:border-destructive/30 rounded-lg text-sm text-red-700 dark:text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Programme */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Programme
            </label>
            {programmes.length > 0 ? (
              <select
                value={programmeId}
                onChange={(e) => {
                  setProgrammeId(e.target.value);
                  setBranchId('');
                }}
                className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2.5 bg-white dark:bg-card text-foreground text-base"
              >
                <option value="">Select your programme</option>
                {programmes.map((prog) => (
                  <option key={prog.id} value={prog.id}>
                    {prog.name}
                    {prog.faculty && ` — ${prog.faculty.name}`}
                  </option>
                ))}
              </select>
            ) : (
              <div className="p-3 bg-primary-light border border-primary/30 dark:border-primary/30 rounded-lg text-sm">
                <p className="text-primary dark:text-primary">
                  No programmes available yet. Contact your admin.
                </p>
              </div>
            )}
          </div>

          {/* Branch */}
          {programmeId && programmeBranches.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Branch
              </label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2.5 bg-white dark:bg-card text-foreground text-base"
              >
                <option value="">Select your branch</option>
                {programmeBranches.map((br) => (
                  <option key={br.id} value={br.id}>
                    {br.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Year/Level */}
          {levels && levels.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Academic Level
              </label>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2.5 bg-white dark:bg-card text-foreground text-base"
              >
                <option value="">Select your level</option>
                {levels.map((level) => (
                  <option key={level.id} value={level.order}>
                    {level.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Period */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Period
            </label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full border border-control-border dark:border-gray-600 rounded-lg px-3 py-2.5 bg-white dark:bg-card text-foreground text-base"
            >
              <option value="">Select your period</option>
              <option value="1">Period 1</option>
              <option value="2">Period 2</option>
              <option value="3">Period 3</option>
            </select>
          </div>

          {/* Submit */}
          <Button variant="default" size="lg" className="w-full" type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Joining...
              </>
            ) : (
              <>
                <GraduationCap className="w-4 h-4" />
                Join {orgName}
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
