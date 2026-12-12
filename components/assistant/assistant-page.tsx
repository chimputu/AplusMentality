'use client';

// Full-page AI Assistant (Mode 2) — same shell/components/state as the
// floating widget, filling the dashboard workspace (header is 4rem tall;
// on mobile the fixed tab bar overlays the bottom, so reserve room for it).
import { AssistantShell } from './assistant-shell';

interface AssistantPageViewProps {
  userRole?: string | null;
}

export function AssistantPageView({ userRole }: AssistantPageViewProps) {
  return (
    <div className="h-[calc(100dvh-4rem-5.25rem)] w-full lg:h-[calc(100dvh-4rem)]">
      <AssistantShell variant="page" userRole={userRole} />
    </div>
  );
}
