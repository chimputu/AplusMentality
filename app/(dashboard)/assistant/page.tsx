export const dynamic = 'force-dynamic';

import { AssistantPageView } from '@/components/assistant/assistant-page';

// Full-page AI Assistant (Mode 2). Auth + shell come from the assistant
// layout; conversation state comes from AssistantProvider (shared with
// the floating widget).
export default function AssistantPage() {
  return <AssistantPageView />;
}
