'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function MaterialWithdrawButton({ materialId, cleanupPending = false }: { materialId: string; cleanupPending?: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function withdraw() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/materials/${materialId}`, { method: 'DELETE' });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        const message = typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
          ? body.error
          : 'Could not withdraw this upload.';
        throw new Error(message);
      }
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not withdraw this upload.');
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
      {!confirming ? (
        <button type="button" onClick={() => setConfirming(true)} className="min-h-11 rounded-lg border border-rose-300 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/30">
          {cleanupPending ? 'Finish withdrawal' : 'Withdraw'}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirm withdrawal">
          <button type="button" onClick={() => void withdraw()} disabled={busy} className="min-h-11 rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50">
            {busy ? 'Withdrawing…' : 'Confirm withdrawal'}
          </button>
          <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="min-h-11 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-200 dark:hover:bg-gray-800">
            Keep upload
          </button>
        </div>
      )}
      {error && <p role="alert" className="max-w-xs text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    </div>
  );
}