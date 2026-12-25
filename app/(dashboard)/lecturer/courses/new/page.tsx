'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';
import { Textarea } from '@/components/ui/textarea';

export default function NewCoursePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    code: '',
    title: '',
    description: '',
    category: '',
    level: '',
    year: '',
    period: '',
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const body: Record<string, unknown> = {
        code: form.code,
        title: form.title,
        description: form.description || undefined,
        category: form.category || undefined,
        level: form.level || undefined,
      };
      if (form.year) body.year = parseInt(form.year);
      if (form.period) body.period = form.period;

      const res = await fetch('/api/lecturer/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        toast.success('Course created successfully');
        router.push('/lecturer/courses');
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to create course');
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to create course');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-narrow mx-auto">
      <div className="mb-6">
        <Link
          href="/lecturer/courses"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Courses
        </Link>
        <h1 className="text-2xl font-bold text-foreground">Create New Course</h1>
        <p className="text-muted-foreground text-sm">
          Add a new course that students can enroll in
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 bg-card border border-border rounded-xl p-6 shadow-sm">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Course Code <span className="text-destructive">*</span>
          </label>
          <Input className="w-full" type="text" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. CS101" />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Course Title <span className="text-destructive">*</span>
          </label>
          <Input className="w-full" type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Introduction to Computer Science" />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Description
          </label>
          <Textarea className="w-full resize-none" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief description of the course..." />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Category
            </label>
            <Input className="w-full" type="text" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Computer Science" />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Level
            </label>
            <Input className="w-full" type="text" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} placeholder="e.g. Beginner" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Year
            </label>
            <Input className="w-full" type="number" min="1" max="10" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} placeholder="e.g. 1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Period
            </label>
            <Input className="w-full" type="text" value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} placeholder="e.g. 2024/2025" />
          </div>
        </div>

        <div className="flex gap-3 pt-4">
          <Button variant="secondary" className="flex-1" type="button" onClick={() => router.back()}>
            Cancel
          </Button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-hover transition disabled:opacity-50"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Creating...' : 'Create Course'}
          </button>
        </div>
      </form>
    </div>
  );
}
