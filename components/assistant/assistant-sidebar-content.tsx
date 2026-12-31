'use client';
import { Button } from '@/components/ui/button';

// Unified AI Assistant sidebar content rendered inside DashboardSidebar when
// navigated to /assistant — replaces the multi-section dashboard menu so only
// ONE clean sidebar renders (Back, + New Chat, RECENT CHATS, and DashboardSidebar's
// compact bottom profile footer), with zero duplicate sidebars or org cards.
import { useRouter } from 'next/navigation';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useOptionalAssistant } from './assistant-context';
import { cn } from '@/lib/utils';

export const ROLE_HOME: Record<string, string> = {
  STUDENT: '/student',
  TUTOR: '/tutor',
  LECTURER: '/lecturer',
  ADMIN: '/admin',
  SUPER_ADMIN: '/admin',
};

export interface AssistantSidebarContentProps {
  collapsed?: boolean;
  onNavigate?: () => void;
  userRole?: string | null;
}

export function AssistantSidebarContent({
  collapsed = false,
  onNavigate,
  userRole,
}: AssistantSidebarContentProps) {
  const router = useRouter();
  const assistant = useOptionalAssistant();

  const effectiveRole = assistant?.userRole ?? userRole ?? '';
  const conversations = assistant?.conversations ?? [];
  const activeConversationId = assistant?.activeConversationId ?? null;
  const loading = assistant?.loading ?? false;

  const handleBack = () => {
    assistant?.setOpen(false);
    onNavigate?.();
    router.push(ROLE_HOME[effectiveRole] ?? '/student');
  };

  const handleNewChat = () => {
    void assistant?.resetConversation();
    onNavigate?.();
  };

  const handleSelectConversation = (id: string) => {
    void assistant?.selectConversation(id);
    onNavigate?.();
  };

  const handleRemoveConversation = (id: string) => {
    void assistant?.removeConversation(id);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className={cn(
          'shrink-0 border-b border-slate-200 px-3 py-3 dark:border-slate-800',
          collapsed ? 'flex flex-col items-center gap-2 px-2' : 'space-y-2',
        )}
      >
        {collapsed ? (
          <>
            <button
              type="button"
              onClick={handleBack}
              aria-label="Back"
              title="Back"
              className="flex size-10 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              disabled={loading}
              aria-label="New Chat"
              title="New Chat"
              className="flex size-10 items-center justify-center rounded-full bg-primary text-white shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Back</span>
            </button>
            <Button
              variant="outline"
              className="w-full justify-start gap-2 rounded-xl border-border bg-card font-medium text-foreground shadow-none hover:bg-muted"
              type="button"
              onClick={handleNewChat}
              disabled={loading}
            >
              <Plus className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>New chat</span>
            </Button>
          </>
        )}
      </div>

      {collapsed ? (
        <div className="min-h-0 flex-1" />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <p className="px-4 pt-3 pb-1.5 text-caption font-semibold tracking-wider text-muted-foreground uppercase dark:text-muted-foreground">
            Recent Chats
          </p>
          <nav
            className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-2 pb-3"
            aria-label="Recent conversations"
          >
            {conversations.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-muted-foreground">No conversations yet.</p>
            ) : (
              conversations.map((c) => {
                const isActive = c.id === activeConversationId;
                return (
                  <div
                    key={c.id}
                    className={cn(
                      'group flex items-center gap-1 rounded-xl px-2.5 py-2 transition-colors',
                      isActive
                        ? 'bg-primary-light text-primary dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-foreground hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectConversation(c.id)}
                      className="min-w-0 flex-1 text-left"
                      aria-current={isActive ? 'true' : undefined}
                    >
                      <span
                        className={cn(
                          'block truncate text-sm',
                          isActive
                            ? 'font-semibold text-primary dark:text-blue-300'
                            : 'font-medium text-slate-800 dark:text-slate-200',
                        )}
                      >
                        {c.title}
                      </span>
                      <span
                        className={cn(
                          'block text-xs tabular-nums',
                          isActive
                            ? 'text-primary/75 dark:text-blue-300/75'
                            : 'text-muted-foreground',
                        )}
                      >
                        {new Date(c.lastMessageAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveConversation(c.id)}
                      aria-label={`Delete conversation ${c.title}`}
                      className="shrink-0 rounded-full p-1.5 text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:bg-red-50 hover:text-destructive focus:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
