'use client';
import { Input } from '@/components/ui/input';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { InstitutionSelect } from '@/components/ui/selects/institution-select';
import { ProgrammeSelect } from '@/components/ui/selects/programme-select';
import { CourseSelect } from '@/components/ui/selects/course-select';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';

interface University {
  id: string;
  name: string;
  code: string;
  academicSystem: 'YEARLY' | 'SEMESTERLY' | 'TRIMESTERLY';
}

export default function CreateAssignmentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [universities, setUniversities] = useState<University[]>([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    contentType: 'google_form',
    embedUrl: '',
    formUrl: '',
    dueDate: '',
    maxScore: '',
    institutionId: '',
    programmeId: '',
    year: 1,
    period: '',
    courseId: '',
  });
  const [file, setFile] = useState<File | null>(null);

  // Load universities for academic system lookup
  useEffect(() => {
    async function loadUniversities() {
      try {
        const res = await fetch('/api/admin/universities');
        if (res.ok) {
          const data = await res.json();
          setUniversities(Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []));
        }
      } catch {
        console.error('Failed to load universities');
      }
    }
    loadUniversities();
  }, []);

  // Get period options based on selected university's academic system
  const getPeriodOptions = () => {
    const uni = universities.find((u) => u.id === form.institutionId);
    if (!uni) return [];

    switch (uni.academicSystem) {
      case 'YEARLY':
        return [{ value: '', label: 'Full Year' }];
      case 'SEMESTERLY':
        return [
          { value: '1', label: 'Semester 1' },
          { value: '2', label: 'Semester 2' },
        ];
      case 'TRIMESTERLY':
        return [
          { value: '1', label: 'Trimester 1' },
          { value: '2', label: 'Trimester 2' },
          { value: '3', label: 'Trimester 3' },
        ];
      default:
        return [];
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let fileUrl = '';
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        const uploadRes = await fetch('/api/upload', { method: 'POST', body: fd });
        if (!uploadRes.ok) throw new Error('File upload failed');
        const { url } = await uploadRes.json();
        fileUrl = url;
      }

      const payload = {
        ...form,
        fileUrl: fileUrl || null,
        contentType: form.contentType,
        maxScore: form.maxScore ? parseInt(form.maxScore) : null,
      };

      const res = await fetch('/api/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        router.push('/admin/assignments');
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to create assignment');
      }
    } catch (err: unknown) {
      toast.error((err instanceof Error ? err.message : String(err)));
    } finally {
      setLoading(false);
    }
  };

  const selectedUni = universities.find((u) => u.id === form.institutionId);

  return (
    <div className="max-w-narrow mx-auto">
      <Link href="/admin/assignments" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4" /> Back
      </Link>
      <h1 className="text-2xl font-bold mb-6">Create Assignment</h1>
      <form onSubmit={handleSubmit} className="space-y-4 bg-card p-6 rounded-xl shadow border">

        {/* ── Academic Scoping ── */}
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Academic Scoping
        </h2>

        {/* Institution */}
        <InstitutionSelect
          value={form.institutionId}
          onChange={(v) => setForm({ ...form, institutionId: v, programmeId: '', period: '', courseId: '' })}
          label="University *"
        />

        {/* Programme */}
        <ProgrammeSelect
          institutionId={form.institutionId}
          value={form.programmeId}
          onChange={(v) => setForm({ ...form, programmeId: v, courseId: '' })}
          label="Programme *"
        />
        {form.institutionId && (
          <p className="text-xs text-muted-foreground dark:text-muted-foreground">
            Showing programmes for {selectedUni?.name}
          </p>
        )}

        {/* Year */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Year *
          </label>
          <select
            value={form.year}
            onChange={(e) => setForm({ ...form, year: parseInt(e.target.value), courseId: '' })}
            required
            className="w-full border border-control-border dark:border-border rounded-lg px-4 py-2 bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((y) => (
              <option key={y} value={y}>
                Year {y}
              </option>
            ))}
          </select>
        </div>

        {/* Period */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Period *
          </label>
          <select
            value={form.period}
            onChange={(e) => setForm({ ...form, period: e.target.value, courseId: '' })}
            required
            disabled={!form.institutionId}
            className="w-full border border-control-border dark:border-border rounded-lg px-4 py-2 bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition disabled:opacity-50"
          >
            <option value="">Select period</option>
            {getPeriodOptions().map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Course */}
        <CourseSelect
          programmeId={form.programmeId}
          universityId={form.institutionId}
          year={form.year}
          period={form.period}
          value={form.courseId}
          onChange={(v) => setForm({ ...form, courseId: v })}
          label="Course *"
        />

        <hr className="border-border" />

        {/* ── Assignment Details ── */}
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Assignment Details
        </h2>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Title *</label>
          <Input className="w-full" type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Assignment 2 — Data Structures" />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Description</label>
          <Textarea className="w-full resize-none" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Assignment description and instructions..." />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Content Type</label>
          <select
            className="w-full border border-control-border dark:border-border rounded-lg px-4 py-2 bg-card text-foreground"
            value={form.contentType}
            onChange={(e) => setForm({ ...form, contentType: e.target.value })}
          >
            <option value="google_form">Google Form</option>
            <option value="pdf">PDF</option>
            <option value="image">Image</option>
          </select>
        </div>
        {form.contentType === 'google_form' && (
          <>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Embed URL *</label>
              <Input className="w-full" type="url" value={form.embedUrl} onChange={(e) => setForm({ ...form, embedUrl: e.target.value })} required placeholder="https://docs.google.com/forms/d/e/..." />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Shareable Link *</label>
              <Input className="w-full" type="url" value={form.formUrl} onChange={(e) => setForm({ ...form, formUrl: e.target.value })} required placeholder="https://forms.gle/..." />
            </div>
          </>
        )}
        {(form.contentType === 'pdf' || form.contentType === 'image') && (
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Upload File *</label>
            <input
              type="file"
              accept={form.contentType === 'pdf' ? '.pdf' : 'image/*'}
              onChange={handleFileChange}
              className="w-full"
              required
            />
            {file && <p className="text-sm text-success mt-1">Selected: {file.name}</p>}
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Due Date (optional)</label>
          <Input className="w-full" type="datetime-local" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Max Score (optional)</label>
          <Input className="w-full" type="number" value={form.maxScore} onChange={(e) => setForm({ ...form, maxScore: e.target.value })} placeholder="100" />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary text-white py-3 rounded-lg hover:bg-primary-hover disabled:opacity-50 transition flex items-center justify-center gap-2 font-medium"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Creating Assignment...
            </>
          ) : (
            'Create Assignment'
          )}
        </button>
      </form>
    </div>
  );
}