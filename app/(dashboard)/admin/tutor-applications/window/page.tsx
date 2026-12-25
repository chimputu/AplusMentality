import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
export const dynamic = 'force-dynamic';

import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import {
  CalendarDays,
  Clock,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  ArrowLeft,
  Check,
  X,
} from 'lucide-react';
import Link from 'next/link';
import {
  createWindowAction,
  toggleWindowAction,
  deleteWindowAction,
} from './actions';

// ============================================
// Page Component
// ============================================

export default async function WindowManagementPage() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const user = await prisma.user.findUnique({ where: { clerkId: userId! } });
  if (!user || (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN')) {
    redirect('/unauthorized');
  }

  const windows = await prisma.applicationWindow.findMany({
    orderBy: { createdAt: 'desc' },
  });

  // Serialize dates to ISO strings to avoid timezone hydration mismatches
  const serializedWindows = windows.map((win) => ({
    ...win,
    opensAt: win.opensAt?.toISOString() ?? null,
    closesAt: win.closesAt?.toISOString() ?? null,
    createdAt: win.createdAt.toISOString(),
    notifiedAt: win.notifiedAt?.toISOString() ?? null,
  }));

  return (
    <div className="p-4 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Link
            href="/admin/tutor-applications"
            className="text-muted-foreground hover:text-foreground dark:text-muted-foreground dark:hover:text-gray-200 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl font-bold text-foreground">
            Application Windows
          </h1>
        </div>
        <p className="text-muted-foreground dark:text-muted-foreground mt-1">
          Control when tutor applications are open or closed.
        </p>
      </div>

      {/* Create New Window Form */}
      <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border p-6 mb-8">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <Plus className="w-5 h-5 text-primary" />
          Create New Window
        </h2>
        <form action={createWindowAction} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Opens At
              </label>
              <Input className="w-full" type="datetime-local" name="opensAt" />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Closes At
              </label>
              <Input className="w-full" type="datetime-local" name="closesAt" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Public Message (optional)
            </label>
            <Textarea className="w-full resize-none" name="publicMessage" rows={2} placeholder="e.g. Tutor applications are now open for the 2025 academic year." />
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                name="isOpen"
                defaultChecked
                className="w-4 h-4 text-primary border-control-border rounded focus:ring-ring"
              />
              <span className="text-sm text-foreground">
                Open immediately
              </span>
            </label>
          </div>
          <Button variant="default" className="w-full" type="submit">
            <Plus className="w-4 h-4" />
            Create Window
          </Button>
        </form>
      </div>

      {/* Windows List */}
      <div className="bg-card rounded-2xl shadow-sm border border-border dark:border-border">
        <div className="p-6 border-b border-border dark:border-border">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-primary" />
            Existing Windows
          </h2>
        </div>

        {serializedWindows.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Clock className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-muted-foreground" />
            <p>No application windows yet.</p>
            <p className="text-sm mt-1">Create one above to open tutor applications.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {serializedWindows.map((win) => (
              <WindowRow key={win.id} window={win} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================
// Window Row Component
// ============================================

function WindowRow({ window: win }: { window: { id: string; title?: string; isOpen?: boolean; opensAt?: string | null; closesAt?: string | null; createdAt?: string; notifiedAt?: string | null; publicMessage?: string | null; institutionId?: string | null } }) {
  return (
    <div className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          {/* Status badge */}
          <div className="flex items-center gap-2">
            {win.isOpen ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-bg text-success dark:bg-success-bg dark:text-success">
                <Check className="w-3 h-3" />
                Open
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-destructive/10 text-destructive dark:bg-destructive/10 dark:text-destructive">
                <X className="w-3 h-3" />
                Closed
              </span>
            )}
            {win.opensAt && (
              <span className="text-xs text-muted-foreground">
                Opens: {new Date(win.opensAt).toISOString().replace('T', ' ').substring(0, 16).replace('T', ' ')}
              </span>
            )}
            {win.closesAt && (
              <span className="text-xs text-muted-foreground">
                Closes: {new Date(win.closesAt).toISOString().replace('T', ' ').substring(0, 16).replace('T', ' ')}
              </span>
            )}
          </div>

          {/* Public message */}
          {win.publicMessage && (
            <p className="text-sm text-muted-foreground dark:text-muted-foreground italic">
              &ldquo;{win.publicMessage}&rdquo;
            </p>
          )}

          {/* Metadata */}
          <p className="text-xs text-muted-foreground dark:text-muted-foreground">
            Created {new Date(win.createdAt || '').toISOString().replace('T', ' ').substring(0, 16).replace('T', ' ')}
            {win.notifiedAt && ` · Notified ${new Date(win.notifiedAt).toISOString().replace('T', ' ').substring(0, 16).replace('T', ' ')}`}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* Toggle open/closed */}
          <form action={() => toggleWindowAction(win.id)}>
            <button
              type="submit"
              className={`p-2 rounded-lg transition ${
                win.isOpen
                  ? 'text-destructive hover:bg-red-50 dark:hover:bg-red-900/20'
                  : 'text-success hover:bg-green-50 dark:hover:bg-green-900/20'
              }`}
              title={win.isOpen ? 'Close window' : 'Open window'}
            >
              {win.isOpen ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </form>

          {/* Delete */}
          <form
            action={async () => {
              'use server';
              await deleteWindowAction(win.id);
            }}
          >
            <button
              type="submit"
              className="p-2 rounded-lg text-destructive hover:bg-red-50 dark:hover:bg-red-900/20 transition"
              title="Delete window"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

