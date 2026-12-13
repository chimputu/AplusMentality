export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import { getDashboardData } from '@/lib/dashboard/get-dashboard-data';
import DashboardHome, { DashboardSkeleton } from '@/components/dashboard/DashboardHome';

async function StudentDashboardContent() {
  const data = await getDashboardData();
  return <DashboardHome data={data} />;
}

export default function StudentPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <StudentDashboardContent />
    </Suspense>
  );
}
