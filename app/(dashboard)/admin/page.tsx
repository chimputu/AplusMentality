export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import { getDashboardData } from '@/lib/dashboard/get-dashboard-data';
import DashboardHome, { DashboardSkeleton } from '@/components/dashboard/DashboardHome';

// Both admin tiers land here:
// - SUPER_ADMIN (Platform Owner): platform-wide scope, system snapshot.
// - ADMIN (University Admin): locked to their own institution (see lib/auth/scope.ts).
// Data is fetched inside Suspense so the shell streams immediately.
async function AdminDashboardContent() {
  const data = await getDashboardData();
  return <DashboardHome data={data} />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AdminDashboardContent />
    </Suspense>
  );
}
