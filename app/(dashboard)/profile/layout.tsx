import type { ReactNode } from 'react';
import { requireAuth } from '@/lib/auth';
import { getActiveGlobalAnnouncement } from '@/lib/actions/banner';
import DashboardLayout from '@/components/DashboardLayout';

// All-roles layout for the dedicated /profile page (same DashboardLayout
// shell pattern as the assistant layout).
const PROFILE_ROLES = ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'];

export default async function ProfileLayout({ children }: { children: ReactNode }) {
  const { role, user } = await requireAuth(PROFILE_ROLES);

  let announcement = null;
  try {
    announcement = await getActiveGlobalAnnouncement(user.institutionId);
  } catch (err) {
    console.error('[ProfileLayout] Failed to fetch global announcement:', err);
  }

  return (
    <DashboardLayout role={role} announcement={announcement}>
      <div className="w-full">{children}</div>
    </DashboardLayout>
  );
}
