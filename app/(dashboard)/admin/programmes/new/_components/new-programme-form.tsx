'use client';
import { Input } from '@/components/ui/input';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, ArrowLeft, GraduationCap } from 'lucide-react';
import { createProgramme } from '@/lib/actions/programme-crud';
import { toast } from 'sonner';
import { InstitutionSelect } from '@/components/ui/selects/institution-select';
import { FacultySelect } from '@/components/ui/selects/faculty-select';

export default function NewProgrammeForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [code, setCode] = useState('');
  const [institutionId, setInstitutionId] = useState('');
  const [facultyId, setFacultyId] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    startTransition(async () => {
      try {
        await createProgramme({
          name: name.trim(),
          shortName: shortName.trim() || undefined,
          code: code.trim() || undefined,
          institutionId,
          facultyId: facultyId || undefined,
        });
        toast.success('Programme created successfully');
        router.push('/admin/programmes');
      } catch (err: unknown) {
        toast.error((err instanceof Error ? err.message : String(err)) || 'Failed to create programme');
      }
    });
  };

  return (
    <div className="bg-card rounded-xl shadow-sm border border-border p-6">
      <div className="mb-6">
        <Link
          href="/admin/programmes"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground dark:hover:text-gray-200 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Programmes
        </Link>
        <h1 className="text-2xl font-bold text-foreground">Add Programme</h1>
        <p className="text-muted-foreground dark:text-muted-foreground text-sm mt-1">
          Create a new academic programme for an institution.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <InstitutionSelect
            value={institutionId}
            onChange={(v) => {
              setInstitutionId(v);
              setFacultyId('');
            }}
            disabled={isPending}
          />

          <FacultySelect
            institutionId={institutionId || undefined}
            value={facultyId}
            onChange={setFacultyId}
            disabled={isPending}
          />
        </div>

        {/* Programme Name */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            <GraduationCap className="w-4 h-4 inline mr-1" />
            Programme Name <span className="text-destructive">*</span>
          </label>
          <Input className="w-full disabled:opacity-50" type="text" value={name} onChange={(e) => setName(e.target.value)} required disabled={isPending} placeholder="e.g. BSc Computer Science" />
        </div>

        {/* Short Name */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Short Name
          </label>
          <Input className="w-full disabled:opacity-50" type="text" value={shortName} onChange={(e) => setShortName(e.target.value)} disabled={isPending} placeholder="e.g. BSc CS" />
        </div>

        {/* Code */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Code
          </label>
          <Input className="w-full disabled:opacity-50" type="text" value={code} onChange={(e) => setCode(e.target.value)} disabled={isPending} placeholder="e.g. BSC-CS" />
          <p className="text-xs text-muted-foreground mt-1">
            Must be unique within the selected institution.
          </p>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Link
            href="/admin/programmes"
            className="px-4 py-2 rounded-lg border border-control-border dark:border-border text-foreground hover:bg-muted dark:hover:bg-muted transition"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isPending}
            className="px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary-hover transition disabled:opacity-50 inline-flex items-center gap-2"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <GraduationCap className="w-4 h-4" />
                Create Programme
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
