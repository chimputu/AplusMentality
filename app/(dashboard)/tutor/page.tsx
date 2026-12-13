export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import { getDashboardData } from '@/lib/dashboard/get-dashboard-data';
import DashboardHome, { DashboardSkeleton } from '@/components/dashboard/DashboardHome';

async function TutorDashboardContent() {
  const data = await getDashboardData();
  return <DashboardHome data={data} />;
}

export default function TutorPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <TutorDashboardContent />
    </Suspense>
  );
}
