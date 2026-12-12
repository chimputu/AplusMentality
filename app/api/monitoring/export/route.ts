import type { NextRequest } from 'next/server';
import {
  filtersFromSearchParams,
  monitoringErrorResponse,
  requireMonitoringActor,
} from '@/lib/monitoring/http';
import { exportActivityLogsCsv } from '@/lib/monitoring/queries';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const resolved = await requireMonitoringActor();
  if ('response' in resolved) return resolved.response;
  try {
    const filters = filtersFromSearchParams(req.nextUrl.searchParams);
    const csv = await exportActivityLogsCsv(resolved.actor, filters);
    const filename = filters.userId
      ? `user-activity-${filters.userId}.csv`
      : 'activity-logs.csv';
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return monitoringErrorResponse(error);
  }
}
