import { NextResponse, type NextRequest } from 'next/server';
import {
  filtersFromSearchParams,
  monitoringErrorResponse,
  requireMonitoringActor,
} from '@/lib/monitoring/http';
import { getUserLogDetail } from '@/lib/monitoring/queries';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  const resolved = await requireMonitoringActor();
  if ('response' in resolved) return resolved.response;
  try {
    const { userId } = await params;
    const filters = filtersFromSearchParams(req.nextUrl.searchParams);
    const result = await getUserLogDetail(resolved.actor, userId, filters);
    return NextResponse.json(result);
  } catch (error) {
    return monitoringErrorResponse(error);
  }
}
