import { redirect } from 'next/navigation';

// PWA manifest shortcut target: /ai-assistant → the real /assistant workspace
// (its layout enforces authentication and role access).
export default function AiAssistantShortcutPage() {
  redirect('/assistant');
}
