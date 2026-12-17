'use client';

// Direct Clerk sync for the SUPER_ADMIN sidebar: imports organizations that
// exist in Clerk but not yet in the app DB, then creates Clerk orgs for any
// DB universities not yet linked — so Universities = Institutions =
// Organisations stay identical on both sides. SUPER_ADMIN only (server
// actions enforce this).
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  importMissingClerkOrgs,
  syncAllOrgsToClerk,
} from '@/lib/actions/institution-crud';
import { cn } from '@/lib/utils';
import ConfirmModal from '@/components/ui/confirm-modal';

export function OrgSyncButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleSync = async () => {
    setBusy(true);
    try {
      const imported = await importMissingClerkOrgs();
      const synced = await syncAllOrgsToClerk();
      toast.success(`Sync with Clerk complete: ${imported.message} ${synced.message}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sync with Clerk failed');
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
        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-primary-hover disabled:opacity-50"
      >
        <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin')} aria-hidden="true" />
        {busy ? 'Syncing…' : 'Sync with Clerk'}
      </button>
      <ConfirmModal
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title="Sync with Clerk?"
        description="Sync with Clerk now? This imports any Clerk organizations missing from the app and creates Clerk organizations for any unlinked universities."
        confirmLabel="Sync"
        variant="default"
        onConfirm={handleSync}
        confirmButtonDisabled={busy}
      />
    </>
  );
}
