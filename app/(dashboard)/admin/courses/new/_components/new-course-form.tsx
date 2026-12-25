'use client';
import { PageHeader } from '@/components/ui/page-shell';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { addCourseToProgramme } from '@/lib/actions/programme-tree';
import { ProgrammeSelect } from '@/components/ui/selects/programme-select';
import { InstitutionSelect } from '@/components/ui/selects/institution-select';
import { DataSelect } from '@/components/ui/data-select';
import { Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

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
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Failed to create course');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-prose mx-auto">
      <PageHeader title={<>Add New Course</>} description={<>Add a course to a programme and year</>} className="mb-6" />

      {/* Locked institution badge for ADMIN users */}
      {!isSuperAdmin && lockedInstitutionName && (
        <Badge variant="default" className="mb-4 px-3 py-1.5 text-sm font-medium">
          <Building2 className="size-4" />
          Locked to: {lockedInstitutionName}
        </Badge>
      )}

      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-6">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center gap-2">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                step >= s
                  ? 'bg-primary text-white'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {s}
            </div>
            <span className="text-sm text-muted-foreground">
              {s === 1 ? 'Programme' : s === 2 ? 'Year' : 'Details'}
            </span>
            {s < 3 && <div className="h-px w-8 bg-border" />}
          </div>
        ))}
      </div>

      <Card>
        <CardContent className="pt-6">
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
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
            <Button
              type="button"
              className="w-full"
              onClick={() => selectedProgrammeId && setStep(2)}
              disabled={!selectedProgrammeId}
            >
              Next: Select Year
            </Button>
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
              getValue={(l: { id: string }) => l.id}
              getLabel={(l: { id: string; name?: string }) => l.name || ''}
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
              getValue={(p: { id: string }) => p.id}
              getLabel={(p: { id: string; name?: string }) => p.name || ''}
              placeholder="No period"
              emptyMessage="No periods defined for this institution."
              errorMessage="Couldn't load periods."
            />
            <div className="flex gap-3">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button
                type="button"
                className="flex-1"
                onClick={() => selectedLevelId && setStep(3)}
                disabled={!selectedLevelId}
              >
                Next: Course Details
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label className="mb-1">Course Code</Label>
              <Input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="CS101"
              />
            </div>
            <div>
              <Label className="mb-1">Course Name</Label>
              <Input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Introduction to Computer Science"
              />
            </div>
            <div>
              <Label className="mb-1">Description (optional)</Label>
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="resize-none"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setStep(2)}>
                Back
              </Button>
              <Button type="submit" loading={loading} className="flex-1">
                {loading ? 'Creating...' : 'Create Course'}
              </Button>
            </div>
          </form>
        )}
        </CardContent>
      </Card>
    </div>
  );
}
