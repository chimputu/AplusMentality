'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';
import { deleteQuestion } from '@/lib/actions/questions';

export default function DeleteQuestionButton({ questionId }: { questionId: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteQuestion(questionId);
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Failed to delete question');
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
        aria-label="Delete question"
      >
        <Trash2 className="w-4 h-4" />
      </button>
      <ConfirmModal
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title="Delete question?"
        description="Are you sure you want to delete this question?"
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
        confirmButtonDisabled={deleting}
      />
    </>
  );
}
