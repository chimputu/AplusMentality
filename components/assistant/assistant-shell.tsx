'use client';

// Shared assistant layout used by both the floating widget and the
// full-page /assistant view — identical messages, quick actions, and
// floating input in both modes. The full-page view has no header banner:
// it fills the workspace, with a Back control atop its sidebar.
import { useRouter } from 'next/navigation';
import { ArrowLeft, MessageSquarePlus, Trash2 } from 'lucide-react';
import { AssistantHeader } from './assistant-header';
import { MessageList } from './message-list';
import { QuickActionsGrid } from './quick-actions';
import { FloatingChatInput } from './floating-chat-input';
import { useAssistant } from './assistant-context';
import { cn } from '@/lib/utils';

const ROLE_HOME: Record<string, string> = {
  STUDENT: '/student',
  TUTOR: '/tutor',
  LECTURER: '/lecturer',
  ADMIN: '/admin',
  SUPER_ADMIN: '/admin',
};

interface AssistantShellProps {
  variant: 'widget' | 'page';
  userRole?: string | null;
}

export function AssistantShell({ variant, userRole }: AssistantShellProps) {
  const router = useRouter();
  const {
    messages,
    initialized,
    firstName,
    userRole: contextUserRole,
    resetConversation,
    conversations,
    activeConversationId,
    selectConversation,
    removeConversation,
    setOpen,
    loading,
  } = useAssistant();

  const isPage = variant === 'page';
  const hasUserMessage = messages.some((m) => m.role === 'user');
  const showWelcome = initialized && !hasUserMessage;
  const greetingMessage = messages.find((m) => m.id === 'greeting' && m.role === 'assistant');
  const welcomeText =
    greetingMessage?.content ??
    `Hi ${firstName ?? 'there'}! 👋 New conversation started. What can I help you with?`;

  const handleExpand = () => {
    setOpen(false);
    router.push('/assistant');
  };

  const handleBack = () => {
    setOpen(false);
    router.push(ROLE_HOME[contextUserRole ?? userRole ?? ''] ?? '/student');
  };

  const backButton = (
    <button
      type="button"
      onClick={handleBack}
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Back
    </button>
  );

  const mainColumn = (
    <div className="mx-auto flex w-full max-w-3xl min-h-0 flex-1 flex-col">
      {isPage ? (
        <div className="flex items-center px-4 pt-3 lg:hidden">{backButton}</div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {showWelcome ? (
          <div className="px-4 pt-4">
            <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
              <p className="text-sm whitespace-pre-wrap text-slate-800">{welcomeText}</p>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">Just now</p>
            <hr className="my-4 border-slate-200/70" />
            <QuickActionsGrid />
          </div>
        ) : null}
        {!initialized ? (
          <p className="px-4 py-6 text-center text-sm text-slate-400">Loading conversation…</p>
        ) : (
          <MessageList hideGreeting={showWelcome} />
        )}
      </div>
      <FloatingChatInput autoFocus={variant === 'widget'} />
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50">
      {/* Header banner removed from the full-page view (Back lives in the
          sidebar). The docked widget keeps its slim title/controls row. */}
      {isPage ? null : (
        <AssistantHeader
          onClose={() => setOpen(false)}
          onExpand={handleExpand}
        />
      )}

      {isPage ? (
        <div className="flex min-h-0 flex-1">
          <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white/70 lg:flex">
            <div className="space-y-2 border-b border-slate-200/70 p-3">
              <div>{backButton}</div>
              <button
                type="button"
                onClick={() => void resetConversation()}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:opacity-50"
              >
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                New Chat
              </button>
            </div>
            <p className="px-4 pt-3 pb-1 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Recent Chats
            </p>
            <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3" aria-label="Recent conversations">
              {conversations.length === 0 ? (
                <p className="px-2 py-2 text-xs text-slate-400">No conversations yet.</p>
              ) : (
                conversations.map((c) => (
                  <div
                    key={c.id}
                    className={cn(
                      'group flex items-center gap-1 rounded-lg px-2 py-1.5',
                      c.id === activeConversationId ? 'bg-blue-50' : 'hover:bg-slate-100',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => void selectConversation(c.id)}
                      className="min-w-0 flex-1 text-left"
                      aria-current={c.id === activeConversationId ? 'true' : undefined}
                    >
                      <span className="block truncate text-sm font-medium text-slate-800">
                        {c.title}
                      </span>
                      <span className="block text-xs text-slate-400">
                        {new Date(c.lastMessageAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeConversation(c.id)}
                      aria-label={`Delete conversation ${c.title}`}
                      className="shrink-0 rounded-full p-1.5 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-red-50 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </nav>
          </aside>
          {mainColumn}
        </div>
      ) : (
        mainColumn
      )}
    </div>
  );
}
