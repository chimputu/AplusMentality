// components/DeleteButton.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';

interface DeleteButtonProps {
  apiUrl: string;
  itemName: string;
  confirmMessage?: string;
}

export default function DeleteButton({
  apiUrl,
  itemName,
  confirmMessage,
}: DeleteButtonProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const message =
    confirmMessage ||
    `Are you sure you want to delete "${itemName}"? This cannot be undone.`;

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(apiUrl, { method: 'DELETE' });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to delete');
      }

      router.refresh();
    } catch (e: unknown) {
      toast.error((e instanceof Error ? e.message : String(e)) || 'Failed to delete');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setShowConfirm(true)}
        disabled={deleting}
        className="text-destructive hover:text-red-700 dark:text-destructive dark:hover:text-red-300 disabled:opacity-50 inline-flex items-center"
        title="Delete"
      >
        {deleting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Trash2 className="w-4 h-4" />
        )}
      </button>
      <ConfirmModal
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title="Delete?"
        description={message}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
        confirmButtonDisabled={deleting}
      />
    </>
  );
}