'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2, Info, Send } from 'lucide-react';
import {
  DELIVERY_MODE_OPTIONS,
  MOBILE_MONEY_COMING_SOON_NOTE,
  calculateTutoringQuote,
  formatWorkloadLabel,
  type TutoringDeliveryMode,
  type TutoringSessionType,
  type TutoringWorkloadLevel,
} from '@/lib/tutoring-pricing';

export interface TutorRequestCourseOption {
  id: string;
  code: string;
  title: string;
  tutoringWorkloadLevel: TutoringWorkloadLevel | null;
}

export function TutorRequestForm({
  tutorId,
  tutorName,
  courses,
}: {
  tutorId: string;
  tutorName: string;
  courses: TutorRequestCourseOption[];
}) {
  const [courseId, setCourseId] = useState<string>(courses[0]?.id ?? '');
  const [sessionType, setSessionType] = useState<TutoringSessionType>('PERSONAL');
  const [deliveryMode, setDeliveryMode] = useState<TutoringDeliveryMode>('ONLINE');
  const [studentPhone, setStudentPhone] = useState('');
  const [preferredAt, setPreferredAt] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedQuote, setSubmittedQuote] = useState<string | null>(null);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === courseId) ?? null,
    [courses, courseId],
  );

  const previewQuote = useMemo(
    () =>
      calculateTutoringQuote({
        sessionType,
        deliveryMode,
        workloadLevel: selectedCourse?.tutoringWorkloadLevel ?? null,
      }),
    [sessionType, deliveryMode, selectedCourse],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/student/tutors/${encodeURIComponent(tutorId)}/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: courseId || null,
          courseNeeded: selectedCourse
            ? `${selectedCourse.code} — ${selectedCourse.title}`
            : null,
          sessionType,
          deliveryMode,
          studentPhone: studentPhone.trim() || null,
          preferredAt: preferredAt ? new Date(preferredAt).toISOString() : null,
          message,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        priceQuote?: { displayLabel?: string };
      };
      if (!res.ok) {
        setError(json.error ?? 'Could not send tutoring request.');
        return;
      }
      setSubmittedQuote(json.priceQuote?.displayLabel ?? previewQuote.displayLabel);
      setMessage('');
    } catch {
      setError('Network error while sending request.');
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedQuote) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 space-y-2">
        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold text-sm">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Request sent to {tutorName}
        </div>
        <p className="text-sm text-foreground">
          Saved price quote: <span className="font-semibold">{submittedQuote}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          No payment has been collected. {MOBILE_MONEY_COMING_SOON_NOTE}
        </p>
        <button
          type="button"
          onClick={() => setSubmittedQuote(null)}
          className="mt-2 inline-flex min-h-9 items-center rounded-full border border-border bg-card px-4 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition"
        >
          Send another request
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="req-session-type" className="block text-xs font-medium text-foreground mb-1">
            Tutoring type
          </label>
          <select
            id="req-session-type"
            value={sessionType}
            onChange={(e) => setSessionType(e.target.value as TutoringSessionType)}
            className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          >
            <option value="PERSONAL">Individual (1-on-1)</option>
            <option value="GROUP">Group (2 or more students)</option>
          </select>
        </div>

        <div>
          <label htmlFor="req-delivery-mode" className="block text-xs font-medium text-foreground mb-1">
            Delivery mode (same price)
          </label>
          <select
            id="req-delivery-mode"
            value={deliveryMode}
            onChange={(e) => setDeliveryMode(e.target.value as TutoringDeliveryMode)}
            className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          >
            {DELIVERY_MODE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {courses.length > 0 && (
        <div>
          <label htmlFor="req-course-id" className="block text-xs font-medium text-foreground mb-1">
            Course
          </label>
          <select
            id="req-course-id"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Exact price shown BEFORE sending request */}
      <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 flex items-start gap-3">
        <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs sm:text-sm space-y-1">
          <p className="font-semibold text-foreground">
            Estimated price: <span className="text-primary">{previewQuote.displayLabel}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {sessionType === 'GROUP'
              ? 'Group rate applies to 2 or more students per course.'
              : selectedCourse
                ? `Course workload level: ${formatWorkloadLabel(selectedCourse.tutoringWorkloadLevel)}.`
                : 'Select a course to see its exact workload price.'}{' '}
            Each tutoring session lasts up to 2 hours. Online, Physical, and Hybrid are all the same price. The server confirms and saves this price when you submit.
          </p>
          <p className="text-xs text-muted-foreground">
            No payment collected now. {MOBILE_MONEY_COMING_SOON_NOTE}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="req-phone" className="block text-xs font-medium text-foreground mb-1">
            Phone number (optional)
          </label>
          <input
            id="req-phone"
            type="tel"
            value={studentPhone}
            onChange={(e) => setStudentPhone(e.target.value)}
            placeholder="+260 97 ..."
            className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
        </div>
        <div>
          <label htmlFor="req-preferred" className="block text-xs font-medium text-foreground mb-1">
            Preferred date &amp; time (optional)
          </label>
          <input
            id="req-preferred"
            type="datetime-local"
            value={preferredAt}
            onChange={(e) => setPreferredAt(e.target.value)}
            className="w-full h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
        </div>
      </div>

      <div>
        <label htmlFor="req-message" className="block text-xs font-medium text-foreground mb-1">
          What do you need help with? *
        </label>
        <textarea
          id="req-message"
          required
          rows={3}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Topics, upcoming test date, or questions you want to cover..."
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
        />
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover transition disabled:opacity-50"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {submitting ? 'Sending request...' : 'Send request'}
      </button>
    </form>
  );
}
