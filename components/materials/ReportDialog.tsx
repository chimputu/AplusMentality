'use client';

import { useEffect, useRef, useState } from 'react';

const REPORT_REASONS = [
  ['COPYRIGHT', 'Copyright or rights concern'],
  ['MALWARE', 'Possible unsafe file'],
  ['INCORRECT', 'Incorrect or misleading material'],
  ['INAPPROPRIATE', 'Inappropriate content'],
  ['DUPLICATE', 'Duplicate material'],
  ['OTHER', 'Other'],
] as const;

export default function ReportDialog({ materialId }: { materialId: string }) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const reasonSelectRef = useRef<HTMLSelectElement>(null);
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number][0]>('COPYRIGHT');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      reasonSelectRef.current?.focus();
    }
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, [open]);

  async function submitReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`/api/materials/${encodeURIComponent(materialId)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, details: details.trim() || undefined }),
      });
      if (!response.ok) throw new Error(response.status === 401 ? 'Sign in to report this material.' : 'The report could not be submitted.');
      setMessage('Report submitted for review.');
      setDetails('');
      setOpen(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The report could not be submitted.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-lg px-3 text-sm font-medium text-red-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:text-red-300">Report material</button>
      <dialog
        ref={dialogRef}
        aria-modal="true"
        aria-labelledby="material-report-title"
        onClose={() => {
          setOpen(false);
          triggerRef.current?.focus();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border-0 bg-white p-5 text-gray-900 shadow-xl backdrop:bg-black/60 dark:bg-gray-900 dark:text-gray-100"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="material-report-title" className="text-lg font-semibold text-gray-950 dark:text-white">Report this material</h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">Reports are reviewed by the institution or platform moderation team.</p>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close report dialog" className="min-h-11 min-w-11 rounded-lg text-gray-600 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-gray-300 dark:hover:bg-gray-800">×</button>
        </div>
        <form onSubmit={submitReport} className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-gray-100">Reason</span>
            <select ref={reasonSelectRef} autoFocus value={reason} onChange={(event) => setReason(event.target.value as typeof reason)} className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100">
              {REPORT_REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-gray-100">Details (optional)</span>
            <textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={1000} rows={4} className="w-full rounded-lg border border-gray-300 bg-white p-3 text-sm dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100" />
            <span className="mt-1 block text-right text-xs text-gray-500">{details.length}/1000</span>
          </label>
          {message && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{message}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-lg border border-gray-300 px-4 text-sm font-medium dark:border-gray-600 dark:text-gray-100">Cancel</button>
            <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600">{busy ? 'Submitting…' : 'Submit report'}</button>
          </div>
        </form>
      </dialog>
      {message && !open && <p role="status" className="mt-2 text-sm text-gray-600 dark:text-gray-300">{message}</p>}
    </>
  );
}