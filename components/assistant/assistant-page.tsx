'use client';

// Full-page AI Assistant (Mode 2) — same shell/components/state as the
// floating widget, centered in a max-w-3xl column with recent chats.
import { AssistantShell } from './assistant-shell';

interface AssistantPageViewProps {
  userRole?: string | null;
}

export function AssistantPageView({ userRole }: AssistantPageViewProps) {
  return (
    <div className="h-[calc(100dvh-4rem)] w-full">
      <AssistantShell variant="page" userRole={userRole} />
    </div>
  );
}
