import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth';
import { getActiveGlobalAnnouncement } from '@/lib/actions/banner';
import DashboardLayout from '@/components/DashboardLayout';
import { AIAssistantWrapper } from '@/components/ai/ai-assistant-wrapper';

export default async function MaterialsLayout({ children }: { children: ReactNode }) {
  const { role, user } = await requireAuth(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (role === 'STUDENT' && !user.onboarded && !(user.institutionId && user.programmeId && user.year)) {
    redirect('/onboarding');
  }

  const announcement = await getActiveGlobalAnnouncement();
  return (
    <DashboardLayout role={role} announcement={announcement}>
      <div className="w-full">{children}</div>
      <AIAssistantWrapper
        userFirstName={user.firstName ?? null}
        userRole={user.role ?? null}
        userInstitution={user.institution?.shortName ?? user.institution?.name ?? null}
      />
    </DashboardLayout>
  );
}