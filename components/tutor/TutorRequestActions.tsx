'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Check, CheckCheck, Pencil, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import ConfirmModal from '@/components/ui/confirm-modal';

interface TutorRequestActionsProps {
  requestId: string;
  studentName: string;
  status: string;
  preferredAt: string | null;
  adminNotes: string | null;
}

type ModalMode = 'accept' | 'update' | 'decline' | null;

export function TutorRequestActions({
  requestId,
  studentName,
  status,
  preferredAt,
  adminNotes,
}: TutorRequestActionsProps) {
  const router = useRouter();
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [timeInput, setTimeInput] = useState(preferredAt ?? '');
  const [notesInput, setNotesInput] = useState(adminNotes ?? '');
  const [submitting, setSubmitting] = useState(false);

  const openModal = (mode: ModalMode) => {
    setTimeInput(preferredAt ?? '');
    setNotesInput(mode === 'decline' ? '' : (adminNotes ?? ''));
    setModalMode(mode);
  };

  const submitUpdate = async (
    nextStatus: 'ACCEPTED' | 'REJECTED' | 'COMPLETED',
    payload?: { preferredAt?: string | null; adminNotes?: string | null },
  ) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tutor/requests/${encodeURIComponent(requestId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          ...(payload?.preferredAt !== undefined ? { preferredAt: payload.preferredAt } : {}),
          ...(payload?.adminNotes !== undefined ? { adminNotes: payload.adminNotes } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update request');
      }
      const message =
        nextStatus === 'ACCEPTED'
          ? modalMode === 'update'
            ? 'Session details updated'
            : 'Request accepted'
          : nextStatus === 'REJECTED'
            ? 'Request declined'
            : 'Session marked as completed';
      toast.success(message);
      setModalMode(null);
      setConfirmComplete(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'COMPLETED' || status === 'REJECTED') {
    return null;
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border mt-3">
        {status === 'PENDING' && (
          <>
            <Button
              size="sm"
              variant="default"
              disabled={submitting}
              onClick={() => openModal('accept')}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Accept
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={submitting}
              onClick={() => openModal('decline')}
              className="text-destructive border-destructive/30 hover:bg-destructive/10"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Decline
            </Button>
          </>
        )}

        {status === 'ACCEPTED' && (
          <>
            <Button
              size="sm"
              variant="default"
              disabled={submitting}
              onClick={() => setConfirmComplete(true)}
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark Completed
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={submitting}
              onClick={() => openModal('update')}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Update Details
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={submitting}
              onClick={() => openModal('decline')}
              className="text-destructive border-destructive/30 hover:bg-destructive/10"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </Button>
          </>
        )}
      </div>

      {modalMode && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            modalMode === 'accept'
              ? `Accept request from ${studentName}`
              : modalMode === 'update'
                ? `Update session details for ${studentName}`
                : `Decline request from ${studentName}`
          }
          onClick={() => !submitting && setModalMode(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  {modalMode === 'accept'
                    ? 'Accept Tutoring Request'
                    : modalMode === 'update'
                      ? 'Update Session Details'
                      : 'Decline Request'}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Student: {studentName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submitting && setModalMode(null)}
                aria-label="Close modal"
                className="rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {modalMode !== 'decline' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">
                  Confirmed Date &amp; Time
                </label>
                <Input
                  type="text"
                  maxLength={120}
                  value={timeInput}
                  onChange={(e) => setTimeInput(e.target.value)}
                  placeholder="e.g., Sat 27 Dec, 14:00 CAT"
                  className="w-full"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                {modalMode === 'decline'
                  ? 'Reason (optional)'
                  : 'Meeting Link / Location / Notes'}
              </label>
              <Textarea
                rows={3}
                maxLength={1000}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder={
                  modalMode === 'decline'
                    ? 'Let the student know why you cannot take this session...'
                    : 'Paste a Google Meet / Zoom link, campus room, or preparation notes...'
                }
                className="w-full resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting}
                onClick={() => setModalMode(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={modalMode === 'decline' ? 'destructive' : 'default'}
                size="sm"
                disabled={submitting}
                onClick={() =>
                  void submitUpdate(
                    modalMode === 'decline' ? 'REJECTED' : 'ACCEPTED',
                    {
                      ...(modalMode !== 'decline' ? { preferredAt: timeInput.trim() || null } : {}),
                      adminNotes: notesInput.trim() || null,
                    },
                  )
                }
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {modalMode === 'accept'
                  ? 'Confirm Accept'
                  : modalMode === 'update'
                    ? 'Save Details'
                    : 'Confirm Decline'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmComplete}
        onOpenChange={setConfirmComplete}
        title="Mark session as completed?"
        description={`Confirm that your tutoring session with ${studentName} has been completed.`}
        confirmLabel="Mark Completed"
        onConfirm={() => void submitUpdate('COMPLETED')}
        confirmButtonDisabled={submitting}
      />
    </>
  );
}
