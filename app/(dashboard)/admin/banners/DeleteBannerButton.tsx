'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';
import { deleteBanner } from '@/lib/actions/banner';

export default function DeleteBannerButton({ bannerId }: { bannerId: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const result = await deleteBanner(bannerId);
      if (!result.success) {
        toast.error(result.error || 'Failed to delete banner');
        return;
      }
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete banner');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowConfirm(true)}
        disabled={deleting}
        className="p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-900/30 text-muted-foreground hover:text-destructive dark:hover:text-red-400 transition disabled:opacity-50"
        title="Delete"
        aria-label="Delete banner"
      >
        <Trash2 className="w-4 h-4" />
      </button>
      <ConfirmModal
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title="Delete banner?"
        description="Are you sure you want to delete this banner?"
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
        confirmButtonDisabled={deleting}
      />
    </>
  );
}
