export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import BannerForm from '@/components/banner-form';

export default async function EditBannerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Auth handled by layout (ADMIN + SUPER_ADMIN)
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const isSuperAdmin = role === 'SUPER_ADMIN';
  const { id } = await params;

  const banner = await prisma.banner.findUnique({
    where: { id },
    include: {
      targets: {
        select: {
          institutionId: true,
        },
      },
    },
  });
  if (!banner) {
    notFound();
  }
  const b = banner!;
  const institutionIds = b.targets.map((t) => t.institutionId);

  if (!isSuperAdmin) {
    const ownsBanner =
      (b.scope === 'SPECIFIC') &&
      Boolean(user.institutionId) &&
      (b.institutionId === user.institutionId || institutionIds.includes(user.institutionId!));
    if (!ownsBanner) {
      notFound();
    }
  }

  const initialData = {
    title: b.title,
    message: b.message,
    ctaLabel: b.ctaLabel || '',
    ctaUrl: b.ctaUrl || '',
    imageUrl: b.imageUrl || '',
    variant: b.variant,
    placement: isSuperAdmin ? b.placement : 'DASHBOARD',
    startsAt: b.startsAt.toISOString().slice(0, 16),
    endsAt: b.endsAt ? b.endsAt.toISOString().slice(0, 16) : '',
    isActive: b.isActive,
    priority: b.priority,
    scope: isSuperAdmin ? b.scope : 'SPECIFIC',
    institutionIds: isSuperAdmin ? institutionIds : user.institutionId ? [user.institutionId] : [],
  };

  return (
    <BannerForm
      bannerId={id}
      initialData={initialData}
      isSuperAdmin={isSuperAdmin}
      adminInstitutionId={user.institutionId ?? undefined}
      adminInstitutionName={user.institution?.shortName ?? user.institution?.name ?? undefined}
    />
  );
}
