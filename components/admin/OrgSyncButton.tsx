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

export function OrgSyncButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const handleSync = async () => {
    if (
      !confirm(
        'Sync with Clerk now? This imports any Clerk organizations missing from the app and creates Clerk organizations for any unlinked universities.',
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const imported = await importMissingClerkOrgs();
      const synced = await syncAllOrgsToClerk();
      toast.success('Sync with Clerk complete');
      alert(`${imported.message}\n${synced.message}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sync with Clerk failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleSync}
      disabled={busy}
      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
    >
      <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin')} aria-hidden="true" />
      {busy ? 'Syncing…' : 'Sync with Clerk'}
    </button>
  );
}
