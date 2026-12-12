import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import MonitoringDashboard from '@/components/monitoring/MonitoringDashboard';

export const dynamic = 'force-dynamic';

export default async function AdminMonitoringPage() {
  const { role, user } = await requireAuth(['ADMIN', 'SUPER_ADMIN']);
  const isSuperAdmin = role === 'SUPER_ADMIN';

  const universities = isSuperAdmin
    ? await prisma.university.findMany({
        where: { isActive: true, archivedAt: null },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      })
    : [];

  return (
    <MonitoringDashboard
      mode={isSuperAdmin ? 'super-admin' : 'university-admin'}
      universityName={user.institution?.name ?? null}
      universities={universities}
    />
  );
}
