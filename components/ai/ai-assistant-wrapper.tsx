'use client';

// Error boundary wrapper for the AI Assistant — isolates AI component
// crashes so they never crash the parent page. Renders the shared
// AssistantProvider + floating widget (new dual-mode design).
import { Component, type ReactNode } from 'react';
import { AssistantProvider } from '@/components/assistant/assistant-context';
import { AssistantWidget } from '@/components/assistant/assistant-widget';

class AIErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('[ai-assistant] Crashed:', error);
    // Report to Sentry but don't crash the parent
    import('@sentry/nextjs').then((Sentry) => {
      Sentry.captureException(error);
    });
  }

  render() {
    if (this.state.hasError) {
      // Fail silently — parent page keeps working
      return null;
    }
    return this.props.children;
  }
}

interface AIAssistantWrapperProps {
  userFirstName?: string | null;
  userRole?: string | null;
  userInstitution?: string | null;
  initialConversationId?: string | null;
}

export function AIAssistantWrapper(props: AIAssistantWrapperProps) {
  return (
    <AIErrorBoundary>
      <AssistantProvider {...props}>
        <AssistantWidget userRole={props.userRole} />
      </AssistantProvider>
    </AIErrorBoundary>
  );
}
