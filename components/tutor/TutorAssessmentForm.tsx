'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { Loader2, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export interface AssignedCourseOption {
  id: string;
  code: string;
  title: string;
}

interface TutorAssessmentFormProps {
  kind: 'quiz' | 'assignment' | 'test';
  courses: AssignedCourseOption[];
  defaultCourseId?: string;
}

export function TutorAssessmentForm({
  kind,
  courses,
  defaultCourseId = '',
}: TutorAssessmentFormProps) {
  const router = useRouter();
  const isAssignment = kind === 'assignment';
  const isTest = kind === 'test';
  const hasMaxScore = isAssignment || isTest;
  const endpoint = isAssignment ? '/api/assignments' : isTest ? '/api/tests' : '/api/quizzes';
  const backHref = isAssignment ? '/tutor/assignments' : isTest ? '/tutor/tests' : '/tutor/quizzes';
  const label = isAssignment ? 'Assignment' : isTest ? 'Test' : 'Quiz';
  const pluralLabel = isAssignment ? 'assignments' : isTest ? 'tests' : 'quizzes';

  const initialCourse = courses.some((c) => c.id === defaultCourseId)
    ? defaultCourseId
    : courses[0]?.id ?? '';

  const [courseId, setCourseId] = useState(initialCourse);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [embedUrl, setEmbedUrl] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [maxScore, setMaxScore] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (courses.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center">
        <BookOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" aria-hidden="true" />
        <h3 className="text-base font-semibold text-foreground">No assigned courses yet</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          You can create {pluralLabel} once an admin approves you to teach a course.
        </p>
        <Link
          href="/tutor/teaching"
          className="mt-4 inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition hover:bg-primary-hover"
        >
          Apply to teach a course
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId) {
      toast.error('Please select a course');
      return;
    }
    if (!title.trim()) {
      toast.error('Please enter a title');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        courseId,
        title: title.trim(),
        description: description.trim() || null,
        formUrl: formUrl.trim() || embedUrl.trim() || '',
        embedUrl: embedUrl.trim() || formUrl.trim() || '',
        dueDate: dueDate || null,
        contentType: 'google_form',
      };
      if (hasMaxScore && maxScore.trim()) {
        payload.maxScore = parseInt(maxScore, 10);
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Failed to create ${kind}`);
      }

      toast.success(`${label} created`);
      router.push(backHref);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to create ${kind}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div>
        <label className="mb-1 block text-sm font-medium text-foreground">
          Course *
        </label>
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          required
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-foreground">
          {label} Title *
        </label>
        <Input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            isAssignment
              ? 'e.g., Week 3 Problem Set'
              : isTest
                ? 'e.g., Mid-Semester Revision Test'
                : 'e.g., Chapter 2 Check-in Quiz'
          }
          required
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-foreground">
          Instructions / Description
        </label>
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="Outline what students need to complete..."
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-foreground">
            Google Form / Assessment Link
          </label>
          <Input
            type="url"
            value={formUrl}
            onChange={(e) => setFormUrl(e.target.value)}
            placeholder="https://forms.gle/..."
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-foreground">
            Embed URL (optional)
          </label>
          <Input
            type="url"
            value={embedUrl}
            onChange={(e) => setEmbedUrl(e.target.value)}
            placeholder="https://docs.google.com/forms/.../viewform?embedded=true"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-foreground">
            Due Date (optional)
          </label>
          <Input
            type="datetime-local"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
        {hasMaxScore && (
          <div>
            <label className="mb-1 block text-sm font-medium text-foreground">
              Max Score (optional)
            </label>
            <Input
              type="number"
              min="1"
              value={maxScore}
              onChange={(e) => setMaxScore(e.target.value)}
              placeholder="e.g., 100"
            />
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Creating {label}...
            </>
          ) : (
            `Create ${label}`
          )}
        </Button>
        <Link
          href={backHref}
          className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
