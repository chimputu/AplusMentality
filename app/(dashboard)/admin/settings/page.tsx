export const dynamic = 'force-dynamic';

import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import AdminSettingsClient from './settings-client';

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ institutionId?: string }>;
}) {
  const { userId } = await auth();
  const { institutionId: requestedInstitutionId } = await searchParams;

  let institutionSlug: string | undefined;
  let institutionId: string | undefined;
  let institutions: Array<{ id: string; name: string; slug: string }> = [];
  let isSuperAdmin = false;

  if (userId) {
    const user = await prisma.user.findUnique({ where: { clerkId: userId } });
    isSuperAdmin = user?.role === 'SUPER_ADMIN';

    if (isSuperAdmin) {
      // Platform Owner has no institution of their own: offer every
      // university so they can select any one to manage (e.g. its join slug).
      institutions = await prisma.university.findMany({
        where: { isActive: true, archivedAt: null },
        select: { id: true, name: true, slug: true },
        orderBy: { name: 'asc' },
      });
    }

    const effectiveInstitutionId = isSuperAdmin
      ? institutions.some((i) => i.id === requestedInstitutionId)
        ? requestedInstitutionId
        : (user?.institutionId ?? institutions[0]?.id)
      : (user?.institutionId ?? undefined);

    if (effectiveInstitutionId) {
      const inst = await prisma.university.findUnique({ where: { id: effectiveInstitutionId } });
      if (inst) {
        institutionSlug = inst.slug;
        institutionId = inst.id;
      }
    }
  }

  return (
    <AdminSettingsClient
      institutionSlug={institutionSlug}
      institutionId={institutionId}
      institutions={institutions}
      isSuperAdmin={isSuperAdmin}
    />
  );
}
