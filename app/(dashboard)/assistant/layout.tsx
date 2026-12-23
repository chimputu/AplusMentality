import type { ReactNode } from 'react';
import { requireAuth } from '@/lib/auth';
import { getActiveGlobalAnnouncement } from '@/lib/actions/banner';
import DashboardLayout from '@/components/DashboardLayout';
import { AssistantProvider } from '@/components/assistant/assistant-context';
import { AssistantWidget } from '@/components/assistant/assistant-widget';

const ASSISTANT_ROLES = ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'];

// All-roles layout for the dedicated /assistant page (same DashboardLayout
// shell pattern as the per-role layouts, materials-layout precedent).
// Provider wraps BOTH the page and the floating widget so conversation
// state is shared between the two modes.
export default async function AssistantLayout({ children }: { children: ReactNode }) {
  const { role, user } = await requireAuth(ASSISTANT_ROLES);

  let announcement = null;
  try {
    announcement = await getActiveGlobalAnnouncement(user.institutionId);
  } catch (err) {
    console.error('[AssistantLayout] Failed to fetch global announcement:', err);
  }

  return (
    <AssistantProvider
      userFirstName={user.firstName ?? null}
      userRole={user.role ?? null}
      userInstitution={user.institution?.shortName ?? user.institution?.name ?? null}
    >
      <DashboardLayout role={role} announcement={announcement}>
        <div className="h-full w-full">{children}</div>
        <AssistantWidget userRole={user.role ?? null} />
      </DashboardLayout>
    </AssistantProvider>
  );
}
