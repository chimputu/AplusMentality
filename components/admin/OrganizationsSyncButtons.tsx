'use client';

import { useState } from 'react';
import { syncOrganizationToClerk, syncAllOrgsToClerk, importMissingClerkOrgs } from '@/lib/actions/institution-crud';
import { toast } from 'sonner';

// Client component for the per-institution Sync button.
// (Event handlers cannot live in the server-component page file.)
export function SyncButton({ institutionId }: { institutionId: string }) {
  const [busy, setBusy] = useState(false);
  const handleSync = async () => {
    setBusy(true);
    try {
      const result = await syncOrganizationToClerk(institutionId);
      if (result.success) {
        window.location.reload();
      } else {
        toast.error(result.message || 'Failed to sync organization');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to sync organization');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleSync}
      disabled={busy}
      className="px-3 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors disabled:opacity-50"
    >
      {busy ? 'Syncing…' : 'Sync'}
    </button>
  );
}

// Client component: import Clerk organizations that have no app University
// row (created in the Clerk Dashboard but webhook never landed).
export function ImportFromClerkButton() {
  const [busy, setBusy] = useState(false);
  const handleImport = async () => {
    if (!confirm('Import any Clerk organizations that are missing from this app? Existing universities are linked/updated, not duplicated.')) {
      return;
    }
    setBusy(true);
    try {
      const result = await importMissingClerkOrgs();
      if (result.success) {
        toast.success(result.message);
        window.location.reload();
      } else {
        toast.error(result.message || 'Failed to import organizations from Clerk');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to import organizations from Clerk');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleImport}
      disabled={busy}
      className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 disabled:cursor-not-allowed rounded-md transition-colors"
    >
      {busy ? 'Importing…' : 'Import from Clerk'}
    </button>
  );
}

// Client component for the Sync All button
export function SyncAllButton({ notLinkedCount }: { notLinkedCount: number }) {
  const [busy, setBusy] = useState(false);
  const handleSyncAll = async () => {
    if (!confirm(`This will attempt to sync ${notLinkedCount} unlinked institutions with Clerk. Continue?`)) {
      return;
    }
    setBusy(true);
    try {
      const result = await syncAllOrgsToClerk();
      if (result.success) {
        toast.success(result.message);
        window.location.reload();
      } else {
        toast.error(result.message || 'Failed to sync organizations');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to sync organizations');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleSyncAll}
      disabled={notLinkedCount === 0 || busy}
      className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed rounded-md transition-colors"
    >
      {busy ? 'Syncing…' : `Sync All (${notLinkedCount})`}
    </button>
  );
}
