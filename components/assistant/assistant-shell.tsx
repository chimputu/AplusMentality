'use client';

// Shared assistant workspace used by both the floating widget and the
// full-page /assistant view. In full-page mode there is NO top/sub-header
// banner and NO duplicate inner <aside> (sidebar navigation lives in the
// single unified DashboardSidebar via AssistantSidebarContent), so the chat
// column fills 100% of the workspace cleanly.
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AssistantHeader } from './assistant-header';
import { MessageList } from './message-list';
import { QuickActionsGrid } from './quick-actions';
import { FloatingChatInput } from './floating-chat-input';
import { useAssistant } from './assistant-context';
import {
  AssistantSidebarContent,
  ROLE_HOME,
  type AssistantSidebarContentProps,
} from './assistant-sidebar-content';

export { AssistantSidebarContent, type AssistantSidebarContentProps };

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
    setOpen,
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

  return (
    <div className="flex h-full w-full min-h-0 flex-col bg-slate-50/80">
      {isPage ? (
        <div className="flex shrink-0 items-center border-b border-slate-200/70 bg-white/90 px-4 py-2 lg:hidden">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>
        </div>
      ) : (
        <AssistantHeader
          onClose={() => setOpen(false)}
          onExpand={handleExpand}
        />
      )}

      <div className="mx-auto flex w-full max-w-3xl min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {showWelcome ? (
            <div className="px-4 pt-5">
              <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
                <p className="text-sm whitespace-pre-wrap text-pretty text-slate-800">{welcomeText}</p>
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
    </div>
  );
}
