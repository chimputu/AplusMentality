export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import BannerForm from '@/components/banner-form';

export default async function NewBannerPage() {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const isSuperAdmin = role === 'SUPER_ADMIN';
  return (
    <BannerForm
      isSuperAdmin={isSuperAdmin}
      adminInstitutionId={user.institutionId ?? undefined}
      adminInstitutionName={user.institution?.shortName ?? user.institution?.name ?? undefined}
    />
  );
}
