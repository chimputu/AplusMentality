'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

async function call(url: string, init: RequestInit) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export function ApplyToTeachForm({ courses }: { courses: { id: string; label: string }[] }) {
  const router = useRouter();
  const [courseId, setCourseId] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId) return toast.error('Choose a course');
    setBusy(true);
    try {
      await call('/api/tutor/course-applications', {
        method: 'POST',
        body: JSON.stringify({ courseId, message: message || null }),
      });
      toast.success('Application sent to your university admin');
      setCourseId('');
      setMessage('');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-card rounded-xl border border-border p-5 space-y-3">
      <select
        value={courseId}
        onChange={(e) => setCourseId(e.target.value)}
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
        aria-label="Course"
      >
        <option value="">Select a course you want to teach…</option>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>{c.label}</option>
        ))}
      </select>
      <Textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={1000}
        placeholder="Why are you a good fit to teach this course? (optional)"
      />
      <Button type="submit" disabled={busy || !courseId}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Apply to teach'}
      </Button>
    </form>
  );
}

export function WithdrawApplicationButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await call(`/api/tutor/course-applications?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
          toast.success('Application withdrawn');
          router.refresh();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : 'Failed');
        } finally {
          setBusy(false);
        }
      }}
    >
      Withdraw
    </Button>
  );
}

export function TeachingDecisionButtons({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const decide = async (decision: 'APPROVED' | 'REJECTED') => {
    setBusy(true);
    try {
      await call(`/api/admin/course-teaching/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, note: note || null }),
      });
      toast.success(decision === 'APPROVED' ? 'Tutor assigned to course' : 'Application rejected');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 min-w-[220px]">
      <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="Note (optional)" />
      <div className="flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => decide('APPROVED')}>Approve</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => decide('REJECTED')}>Reject</Button>
      </div>
    </div>
  );
}
