'use client';
import { Button } from '@/components/ui/button';

import { useState } from 'react';
import { syncOrganizationToClerk, syncAllOrgsToClerk, importMissingClerkOrgs } from '@/lib/actions/institution-crud';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';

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
      className="px-3 py-1 text-xs font-medium text-white bg-primary hover:bg-primary-hover rounded-md transition-colors disabled:opacity-50"
    >
      {busy ? 'Syncing…' : 'Sync'}
    </button>
  );
}

// Client component: import Clerk organizations that have no app University
// row (created in the Clerk Dashboard but webhook never landed).
export function ImportFromClerkButton() {
  const [busy, setBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const handleImport = async () => {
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
    <>
      <button
        type="button"
        onClick={() => setShowConfirm(true)}
        disabled={busy}
        className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 disabled:cursor-not-allowed rounded-md transition-colors"
      >
        {busy ? 'Importing…' : 'Import from Clerk'}
      </button>
      <ConfirmModal
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title="Import from Clerk?"
        description="Import any Clerk organizations that are missing from this app? Existing universities are linked/updated, not duplicated."
        confirmLabel="Import"
        variant="default"
        onConfirm={handleImport}
        confirmButtonDisabled={busy}
      />
    </>
  );
}

// Client component for the Sync All button
export function SyncAllButton({ notLinkedCount }: { notLinkedCount: number }) {
  const [busy, setBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const handleSyncAll = async () => {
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
    <>
      <Button variant="ghost" type="button" onClick={() => setShowConfirm(true)} disabled={notLinkedCount === 0 || busy}>
        {busy ? 'Syncing…' : `Sync All (${notLinkedCount})`}
      </Button>
      <ConfirmModal
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title="Sync all institutions?"
        description={`This will attempt to sync ${notLinkedCount} unlinked institutions with Clerk. Continue?`}
        confirmLabel="Sync All"
        variant="default"
        onConfirm={handleSyncAll}
        confirmButtonDisabled={busy}
      />
    </>
  );
}
