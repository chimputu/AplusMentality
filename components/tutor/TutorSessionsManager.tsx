'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Calendar,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Video,
  X,
  CheckCheck,
  UserX,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import ConfirmModal from '@/components/ui/confirm-modal';

export interface TutorSessionItem {
  id: string;
  title: string;
  mode: string;
  scheduledAt: string;
  durationMinutes: number;
  meetingUrl: string | null;
  location: string | null;
  notes: string | null;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
  course: { id: string; code: string; title: string } | null;
  student: { id: string; name: string | null; email: string } | null;
  request: { id: string; studentName: string; studentEmail: string; courseNeeded: string | null } | null;
}

export interface AcceptedRequestOption {
  id: string;
  studentName: string;
  courseNeeded: string | null;
  courseId: string | null;
  preferredAt: string | null;
}

export interface CourseOption {
  id: string;
  code: string;
  title: string;
}

interface TutorSessionsManagerProps {
  sessions: TutorSessionItem[];
  acceptedRequests: AcceptedRequestOption[];
  courses: CourseOption[];
}

function getStatusBadge(status: TutorSessionItem['status']) {
  switch (status) {
    case 'SCHEDULED':
      return 'bg-primary/10 text-primary';
    case 'COMPLETED':
      return 'bg-success-bg text-success';
    case 'CANCELLED':
      return 'bg-muted text-muted-foreground';
    case 'NO_SHOW':
      return 'bg-destructive/10 text-destructive';
  }
}

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function TutorSessionsManager({
  sessions,
  acceptedRequests,
  courses,
}: TutorSessionsManagerProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TutorSessionItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TutorSessionItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [mode, setMode] = useState<'ONLINE' | 'PHYSICAL' | 'HYBRID'>('ONLINE');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [courseId, setCourseId] = useState('');
  const [requestId, setRequestId] = useState('');

  const openCreate = (prefill?: AcceptedRequestOption) => {
    setEditing(null);
    setTitle(
      prefill
        ? `${prefill.courseNeeded || 'Tutoring'} with ${prefill.studentName}`
        : '',
    );
    setMode('ONLINE');
    setScheduledAt('');
    setDurationMinutes('60');
    setMeetingUrl('');
    setLocation('');
    setNotes('');
    setCourseId(prefill?.courseId ?? '');
    setRequestId(prefill?.id ?? '');
    setModalOpen(true);
  };

  const openEdit = (session: TutorSessionItem) => {
    setEditing(session);
    setTitle(session.title);
    setMode(
      session.mode === 'PHYSICAL' || session.mode === 'HYBRID' ? session.mode : 'ONLINE',
    );
    setScheduledAt(toDatetimeLocalValue(session.scheduledAt));
    setDurationMinutes(String(session.durationMinutes));
    setMeetingUrl(session.meetingUrl ?? '');
    setLocation(session.location ?? '');
    setNotes(session.notes ?? '');
    setCourseId(session.course?.id ?? '');
    setRequestId(session.request?.id ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !scheduledAt) {
      toast.error('Title and date/time are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        mode,
        scheduledAt: new Date(scheduledAt).toISOString(),
        durationMinutes: Math.max(15, Math.min(480, parseInt(durationMinutes, 10) || 60)),
        meetingUrl: meetingUrl.trim() || null,
        location: location.trim() || null,
        notes: notes.trim() || null,
        ...(editing
          ? {}
          : {
              courseId: courseId || null,
              requestId: requestId || null,
            }),
      };

      const url = editing
        ? `/api/tutor/sessions/${encodeURIComponent(editing.id)}`
        : '/api/tutor/sessions';
      const method = editing ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save session');
      }

      toast.success(editing ? 'Session updated' : 'Session scheduled');
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (sessionId: string, status: TutorSessionItem['status']) => {
    setBusyId(sessionId);
    try {
      const res = await fetch(`/api/tutor/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update session');
      toast.success(`Session marked as ${status.replace('_', ' ').toLowerCase()}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (sessionId: string) => {
    setBusyId(sessionId);
    try {
      const res = await fetch(`/api/tutor/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to delete session');
      toast.success('Session deleted');
      setPendingDelete(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusyId(null);
    }
  };

  const upcoming = sessions.filter((s) => s.status === 'SCHEDULED');
  const past = sessions.filter((s) => s.status !== 'SCHEDULED');

  const renderCard = (session: TutorSessionItem) => {
    const attendee = session.student?.name || session.request?.studentName || 'Unassigned / Group';
    const isBusy = busyId === session.id;

    return (
      <div
        key={session.id}
        className="rounded-xl border border-border bg-card p-5 space-y-3 hover:shadow-sm transition"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-foreground">{session.title}</h3>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${getStatusBadge(session.status)}`}>
                {session.status.replace('_', ' ')}
              </span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                {session.mode}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Student: <span className="text-foreground font-medium">{attendee}</span>
              {session.course ? ` · ${session.course.code}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => openEdit(session)}
              disabled={isBusy}
              className="rounded-lg p-1.5 text-primary transition hover:bg-primary/10 disabled:opacity-50"
              title="Edit Session"
              aria-label={`Edit ${session.title}`}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setPendingDelete(session)}
              disabled={isBusy}
              className="rounded-lg p-1.5 text-destructive transition hover:bg-destructive/10 disabled:opacity-50"
              title="Delete Session"
              aria-label={`Delete ${session.title}`}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 text-foreground">
            <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {new Date(session.scheduledAt).toLocaleString('en-ZM', {
              dateStyle: 'medium',
              timeStyle: 'short',
              timeZone: 'Africa/Lusaka',
            })}{' '}
            CAT
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {session.durationMinutes} min
          </span>
          {session.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {session.location}
            </span>
          )}
        </div>

        {session.notes && (
          <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-foreground">
            {session.notes}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
          {session.meetingUrl && (
            <a
              href={session.meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition hover:bg-primary/90"
            >
              <Video className="h-3.5 w-3.5" aria-hidden="true" />
              Join Meeting
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
          {session.status === 'SCHEDULED' && (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={isBusy}
                onClick={() => void updateStatus(session.id, 'COMPLETED')}
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark Completed
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={isBusy}
                onClick={() => void updateStatus(session.id, 'NO_SHOW')}
              >
                <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                No-Show
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={isBusy}
                onClick={() => void updateStatus(session.id, 'CANCELLED')}
                className="text-destructive border-destructive/30 hover:bg-destructive/10"
              >
                Cancel
              </Button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span>
            <strong className="text-foreground">{upcoming.length}</strong> upcoming
          </span>
          <span>
            <strong className="text-foreground">{past.length}</strong> past
          </span>
        </div>
        <Button variant="default" onClick={() => openCreate()}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Schedule Session
        </Button>
      </div>

      {acceptedRequests.length > 0 && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-2.5">
          <p className="text-xs font-semibold text-primary">
            Accepted requests ready to schedule
          </p>
          <div className="flex flex-wrap gap-2">
            {acceptedRequests.map((req) => (
              <button
                key={req.id}
                type="button"
                onClick={() => openCreate(req)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:border-primary/40 hover:text-primary"
              >
                <Plus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {req.studentName}
                {req.courseNeeded ? ` · ${req.courseNeeded}` : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Upcoming Sessions</h2>
        {upcoming.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center">
            <Calendar className="h-10 w-10 text-muted-foreground mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">No upcoming sessions scheduled</p>
            <p className="text-xs text-muted-foreground mt-1">
              Schedule a lesson from an accepted request or create a new session above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">{upcoming.map(renderCard)}</div>
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">Past &amp; Cancelled</h2>
          <div className="grid grid-cols-1 gap-4">{past.map(renderCard)}</div>
        </section>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Edit Session' : 'Schedule Session'}
          onClick={() => !submitting && setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-semibold text-foreground">
                {editing ? 'Edit Tutoring Session' : 'Schedule Tutoring Session'}
              </h3>
              <button
                type="button"
                onClick={() => !submitting && setModalOpen(false)}
                aria-label="Close modal"
                className="rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Session Title *</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Calculus II — Integration by Parts"
                required
                maxLength={160}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Date &amp; Time *</label>
                <Input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Duration (minutes)</label>
                <Input
                  type="number"
                  min="15"
                  max="480"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Mode</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as 'ONLINE' | 'PHYSICAL' | 'HYBRID')}
                  className="w-full rounded-control border border-control-border bg-card px-3 py-2 text-sm text-foreground"
                >
                  <option value="ONLINE">Online</option>
                  <option value="PHYSICAL">In-Person</option>
                  <option value="HYBRID">Hybrid</option>
                </select>
              </div>
              {!editing && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Course (optional)</label>
                  <select
                    value={courseId}
                    onChange={(e) => setCourseId(e.target.value)}
                    className="w-full rounded-control border border-control-border bg-card px-3 py-2 text-sm text-foreground"
                  >
                    <option value="">None</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {(mode === 'ONLINE' || mode === 'HYBRID') && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Meeting Link (https://)</label>
                <Input
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder="https://meet.google.com/..."
                />
              </div>
            )}

            {(mode === 'PHYSICAL' || mode === 'HYBRID') && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Campus / Room Location</label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., UNZA Library Study Room 3"
                  maxLength={240}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Lesson Notes / Prep</label>
              <Textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Topics to cover, slides to review, or post-lesson summary..."
                maxLength={2000}
                className="resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="default" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {editing ? 'Save Changes' : 'Schedule Session'}
              </Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete session?"
        description={
          pendingDelete
            ? `Are you sure you want to delete "${pendingDelete.title}"? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => {
          if (pendingDelete) void handleDelete(pendingDelete.id);
        }}
        confirmButtonDisabled={busyId !== null}
      />
    </div>
  );
}
