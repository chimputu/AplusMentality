import type { ReactNode } from 'react';
import { requireAuth } from '@/lib/auth';
import { getActiveGlobalAnnouncement } from '@/lib/actions/banner';
import DashboardLayout from '@/components/DashboardLayout';

const SUPPORT_ROLES = ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'];

export default async function SupportLayout({ children }: { children: ReactNode }) {
  const { role, user } = await requireAuth(SUPPORT_ROLES);

  let announcement = null;
  try {
    announcement = await getActiveGlobalAnnouncement(user.institutionId);
  } catch (err) {
    console.error('[SupportLayout] Failed to fetch global announcement:', err);
  }

  return (
    <DashboardLayout role={role} announcement={announcement}>
      <div className="w-full">{children}</div>
    </DashboardLayout>
  );
}
