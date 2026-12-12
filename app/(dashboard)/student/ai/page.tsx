import { redirect } from 'next/navigation';

// Legacy student-only AI page — the assistant now lives at /assistant
// for all roles (shared provider/components with the floating widget).
export default function StudentAIPage() {
  redirect('/assistant');
}
