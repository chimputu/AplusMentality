'use client';
import { Button } from '@/components/ui/button';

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
    <div className="flex h-full w-full min-h-0 flex-col bg-background">
      {isPage ? (
        <div className="flex shrink-0 items-center border-b border-border bg-card/90 px-4 py-2 lg:hidden">
          <Button variant="ghost" size="sm" className="gap-1.5" type="button" onClick={handleBack}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </Button>
        </div>
      ) : (
        <AssistantHeader
          onClose={() => setOpen(false)}
          onExpand={handleExpand}
        />
      )}

      <div className="mx-auto flex w-full max-w-3xl min-h-0 flex-1 flex-col">
        <div
          className={
            showWelcome && isPage
              ? 'flex min-h-0 flex-1 flex-col justify-center overflow-y-auto overscroll-contain px-4 py-8 sm:px-6'
              : 'min-h-0 flex-1 overflow-y-auto overscroll-contain'
          }
        >
          {showWelcome ? (
            <div className={isPage ? 'mx-auto w-full max-w-2xl' : 'px-4 pt-5'}>
              <div className="mb-8 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-lg font-extrabold text-white shadow-sm ring-4 ring-primary/10">
                  A+
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {firstName ? `Hi ${firstName}, how can I help?` : 'How can I help you today?'}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  Ask about your courses, past papers, deadlines, or study plans.
                </p>
                {!isPage && greetingMessage?.content ? (
                  <p className="sr-only">{welcomeText}</p>
                ) : null}
              </div>
              <QuickActionsGrid />
            </div>
          ) : null}
          {!initialized ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">Loading conversation…</p>
          ) : (
            <MessageList hideGreeting={showWelcome} />
          )}
        </div>
        <FloatingChatInput autoFocus={variant === 'widget'} />
      </div>
    </div>
  );
}
