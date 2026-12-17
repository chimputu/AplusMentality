'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2, Calendar, User } from 'lucide-react';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';

interface Announcement {
  id: string;
  title: string;
  content: string;
  createdAt: string; // ✅ Changed to string
  author: { name: string | null };
}

interface AnnouncementListProps {
  announcements: Announcement[];
  isAdmin?: boolean;
}

export default function AnnouncementList({ announcements, isAdmin = false }: AnnouncementListProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Announcement | null>(null);

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      const res = await fetch(`/api/announcements/${id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to delete announcement');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('An error occurred');
    } finally {
      setDeleting(null);
    }
  };

  if (!announcements || announcements.length === 0) {
    return (
      <div className="text-center py-8 bg-muted/50 rounded-xl">
        <p className="text-muted-foreground text-sm">No announcements yet.</p>
      </div>
    );
  }

  return (
    <>
    <div className="space-y-4">
      {announcements.map((announcement) => (
        <div
          key={announcement.id}
          className="rounded-control border border-control-border p-4 hover:shadow-sm transition dark:bg-card"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <h3 className="font-semibold text-foreground text-lg">
                {announcement.title}
              </h3>
              <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3" />
                  {announcement.author.name || 'Unknown'}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {new Date(announcement.createdAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="text-muted-foreground dark:text-foreground mt-2 text-sm whitespace-pre-wrap">
                {announcement.content}
              </p>
            </div>
            {isAdmin && (
              <button
                onClick={() => setPendingDelete(announcement)}
                disabled={deleting === announcement.id}
                className="text-destructive hover:text-red-700 dark:text-destructive dark:hover:text-red-300 transition flex-shrink-0 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
    <ConfirmModal
      open={pendingDelete !== null}
      onOpenChange={(open) => {
        if (!open) setPendingDelete(null);
      }}
      title="Delete announcement?"
      description={
        pendingDelete
          ? `Are you sure you want to delete "${pendingDelete.title}"? This cannot be undone.`
          : ''
      }
      confirmLabel="Delete"
      variant="destructive"
      onConfirm={() => {
        if (pendingDelete) handleDelete(pendingDelete.id);
      }}
      confirmButtonDisabled={deleting !== null}
    />
    </>
  );
}