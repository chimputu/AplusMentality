// components/NotificationBell.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Bell,
  Megaphone,
  FileQuestion,
  FileCheck,
  ClipboardList,
  Check,
  Loader2,
  School,
} from 'lucide-react';
import type { Role } from '@/generated/prisma/client';
import { ClientPortal } from '@/components/ui/portal';

interface Notification {
  id: string;
  rawId: string;
  type: string;
  title: string;
  description: string;
  createdAt: string;
  author: string;
  seen: boolean;
}

interface NotificationBellProps {
  role: Role;
}

const TYPE_CONFIG: Record<
  string,
  { icon: any; color: string; label: string }
> = {
  announcement: {
    icon: Megaphone,
    color: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
    label: 'Announcement',
  },
  test: {
    icon: FileCheck,
    color:
      'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400',
    label: 'Test',
  },
  quiz: {
    icon: FileQuestion,
    color:
      'bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400',
    label: 'Quiz',
  },
  assignment: {
    icon: ClipboardList,
    color: 'bg-pink-50 dark:bg-pink-900/30 text-pink-600 dark:text-pink-400',
    label: 'Assignment',
  },
  institution_change: {
    icon: School,
    color: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
    label: 'Institution Change',
  },
  tutor_application: {
    icon: School,
    color: 'bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400',
    label: 'Tutor Application',
  },
};

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export default function NotificationBell({ role }: NotificationBellProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [marking, setMarking] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      if (!res.ok) return;
      const data = await res.json();
      setCount(data.count || 0);
      setItems(data.items || []);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30_000);
    return () => clearInterval(interval);
  }, []);

  // Close on click outside / Escape. The panel is portaled to document.body
  // (see below), so "outside" must check BOTH the bell wrapper and the panel.
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        ref.current && !ref.current.contains(target) &&
        panelRef.current && !panelRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const markAsSeen = async (notificationId: string) => {
    try {
      const res = await fetch('/api/notifications/mark-seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId }),
      });
      if (!res.ok) throw new Error(`mark-seen failed: ${res.status}`);
      // Only update the UI once the server has persisted the read state —
      // otherwise the count comes back on the next login.
      setItems((prev) =>
        prev.map((it) =>
          it.id === notificationId ? { ...it, seen: true } : it
        )
      );
      setCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error('Failed to mark seen:', err);
      await fetchNotifications();
    }
  };

  const markAllSeen = async () => {
    setMarking(true);
    try {
      const res = await fetch('/api/notifications/mark-all-seen', { method: 'POST' });
      if (!res.ok) throw new Error(`mark-all-seen failed: ${res.status}`);
      setItems((prev) => prev.map((it) => ({ ...it, seen: true })));
      setCount(0);
    } catch (err) {
      console.error('Failed to mark all seen:', err);
      await fetchNotifications();
    } finally {
      setMarking(false);
    }
  };

  const rolePrefix =
    role === 'ADMIN' || role === 'SUPER_ADMIN'
      ? '/admin'
      : role === 'LECTURER'
        ? '/lecturer'
        : role === 'TUTOR'
          ? '/tutor'
          : '/student';

  const getHref = (n: Notification) => {
    switch (n.type) {
      case 'announcement':
        return `${rolePrefix}/announcements`;
      case 'test':
        return `${rolePrefix}/tests`;
      case 'quiz':
        return `${rolePrefix}/quizzes`;
      case 'assignment':
        return `${rolePrefix}/assignments`;
      case 'institution_change':
        return rolePrefix === '/admin' ? '/admin/change-requests' : '/student/settings';
      case 'tutor_application':
        return rolePrefix === '/admin' ? '/admin/tutor-applications' : '/apply-as-tutor/status';
      default:
        return rolePrefix;
    }
  };

  const handleItemClick = async (item: Notification) => {
    if (!item.seen) {
      await markAsSeen(item.id);
    }
    setIsOpen(false);
    router.push(getHref(item));
  };

  return (
    <div className="relative" ref={ref}>
      {/* Bell Button with Count Badge */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-muted"
        aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Bell className="w-5 h-5 text-muted-foreground" />

        {/* ⭐ Facebook-style count badge */}
        {count > 0 && (
          <span
            className={`
              absolute -top-0.5 -right-0.5 
              h-4 min-w-4 px-0.5
              flex items-center justify-center 
              bg-red-500 text-white text-[10px] font-bold
              rounded-full border-2 border-white dark:border-border
              ${count > 99 ? 'text-[9px]' : ''}
            `}
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {/* Dropdown — portaled to <body> and fixed at every breakpoint.
          WHY: previously this panel was absolutely positioned inside the
          sticky header (z-30 stacking context) inside the dashboard
          column, itself inside the overflow-x-clip root flex. On sm+ the
          in-flow absolute panel was trapped/clipped by those ancestors
          and could render underneath page cards / the mobile tab bar
          (z-[60]) or the drawer (z-50). A body portal + fixed top-right
          anchor + z-[70] escapes every ancestor stacking/clipping
          context. Solid bg-card + border (no glass on notifications). */}
      {isOpen && (
        <ClientPortal>
        <div ref={panelRef} role="dialog" aria-label="Notifications" className="fixed inset-x-3 top-[4.25rem] z-[70] sm:left-auto sm:right-4 sm:w-96 bg-card border border-border rounded-xl shadow-2xl max-h-[min(78dvh,32rem)] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="px-4 py-2.5 border-b border-border flex items-center justify-between flex-shrink-0 min-h-[48px]">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-semibold text-sm text-foreground">
                Notifications
              </h3>
              {count > 0 && (
                <span className="px-1.5 py-0.5 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-[10px] font-bold rounded-full">
                  {count} new
                </span>
              )}
            </div>
            {count > 0 && (
              <button
                onClick={markAllSeen}
                disabled={marking}
                className="min-h-[40px] px-2 text-xs text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
              >
                {marking ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Check className="w-3 h-3" />
                )}
                Mark all read
              </button>
            )}
          </div>

          {/* Items list */}
          <div className="overflow-y-auto flex-1">
            {loading ? (
              <div className="p-6 text-center text-muted-foreground text-sm">
                Loading…
              </div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center">
                <div className="text-4xl mb-2">🔔</div>
                <p className="text-sm text-muted-foreground">
                  No notifications yet
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  You&apos;re all caught up!
                </p>
              </div>
            ) : (
              <div>
                {items.map((item) => {
                  const cfg = TYPE_CONFIG[item.type] || TYPE_CONFIG.announcement;
                  const Icon = cfg.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item)}
                      className={`
                        w-full text-left p-3 border-b border-border 
                        hover:bg-muted /50 transition last:border-b-0
                        ${!item.seen ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''}
                      `}
                    >
                      <div className="flex gap-3">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${cfg.color}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] uppercase font-semibold tracking-wider text-muted-foreground">
                              {cfg.label}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {timeAgo(item.createdAt)}
                            </span>
                            {!item.seen && (
                              <span className="w-1.5 h-1.5 bg-blue-500 rounded-full" />
                            )}
                          </div>
                          <p
                            className={`text-sm truncate ${
                              !item.seen
                                ? 'font-semibold text-foreground'
                                : 'font-medium text-foreground'
                            }`}
                          >
                            {item.title}
                          </p>
                          {item.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                              {item.description}
                            </p>
                          )}
                          <p className="text-[10px] text-muted-foreground mt-1">
                            by {item.author}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {items.length > 0 && (
            <div className="border-t border-border bg-muted dark:bg-background/50 text-center flex-shrink-0">
              <Link
                href={rolePrefix}
                onClick={() => setIsOpen(false)}
                className="flex min-h-[44px] items-center justify-center px-3 text-xs font-medium text-muted-foreground hover:text-foreground dark:hover:text-foreground"
              >
                View all in dashboard
              </Link>
            </div>
          )}
        </div>
        </ClientPortal>
      )}
    </div>
  );
}