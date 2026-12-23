import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/auth';
import { getActiveGlobalAnnouncement } from '@/lib/actions/banner';
import DashboardLayout from '@/components/DashboardLayout';
import { AIAssistantWrapper } from '@/components/ai/ai-assistant-wrapper';

export default async function MaterialsLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === 'development' && process.env.MATERIALS_E2E === '1') {
    return <div className="min-h-dvh bg-muted dark:bg-gray-950">{children}</div>;
  }

  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return <div className="min-h-dvh bg-muted dark:bg-gray-950">{children}</div>;

  const { role, user } = auth;
  if (role === 'STUDENT' && !user.onboarded && !(user.institutionId && user.programmeId && user.year)) {
    redirect('/onboarding');
  }

  const announcement = await getActiveGlobalAnnouncement(user.institutionId);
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