'use client';
import { PageHeader } from '@/components/ui/page-shell';

import dynamic from 'next/dynamic';

// Dynamically import the analytics charts to avoid loading ~300KB recharts bundle on other pages
const AnalyticsCharts = dynamic(() => import('./AnalyticsCharts'), {
  ssr: false,
  loading: () => (
    <div className="max-w-wide mx-auto">
      <PageHeader title={<>Analytics Dashboard</>} description={<>Platform statistics and user activity overview</>} className="mb-6" />
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    </div>
  ),
});

export default function AnalyticsClientWrapper() {
  return <AnalyticsCharts />;
}
