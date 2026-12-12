import { NextResponse, type NextRequest } from 'next/server';
import {
  filtersFromSearchParams,
  monitoringErrorResponse,
  requireMonitoringActor,
} from '@/lib/monitoring/http';
import { getMonitoringSummary } from '@/lib/monitoring/queries';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const resolved = await requireMonitoringActor();
  if ('response' in resolved) return resolved.response;
  try {
    const filters = filtersFromSearchParams(req.nextUrl.searchParams);
    const summary = await getMonitoringSummary(resolved.actor, filters);
    return NextResponse.json(summary);
  } catch (error) {
    return monitoringErrorResponse(error);
  }
}
