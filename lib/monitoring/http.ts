import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import type { MonitoringActor, LogFilters } from '@/lib/monitoring/queries';
import {
  MonitoringNotFoundError,
  MonitoringScopeError,
  MonitoringValidationError,
} from '@/lib/monitoring/queries';

/**
 * Resolve the monitoring actor for an API route.
 * Returns a 401 response when there is no signed-in DB user; authorization
 * scope (403s) is enforced afterwards by the query layer in
 * lib/monitoring/queries.ts, never here.
 */
export async function requireMonitoringActor():
  Promise<{ actor: MonitoringActor } | { response: NextResponse }> {
  const auth = await getAuthUser();
  if (!auth) {
    return {
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }
  return {
    actor: {
      id: auth.user.id,
      role: auth.role,
      institutionId: auth.user.institutionId ?? null,
    },
  };
}

export function monitoringErrorResponse(error: unknown): NextResponse {
  if (
    error instanceof MonitoringScopeError ||
    error instanceof MonitoringValidationError ||
    error instanceof MonitoringNotFoundError
  ) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error('[monitoring] unexpected error', error);
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
}

export function filtersFromSearchParams(sp: URLSearchParams): LogFilters & {
  page: string | null;
  limit: string | null;
  userId: string | null;
} {
  return {
    universityId: sp.get('universityId'),
    role: sp.get('role'),
    category: sp.get('category'),
    status: sp.get('status'),
    search: sp.get('search'),
    from: sp.get('from'),
    to: sp.get('to'),
    loginOnly: sp.get('loginOnly') === 'true' || sp.get('scope') === 'login',
    page: sp.get('page'),
    limit: sp.get('limit'),
    userId: sp.get('userId'),
  };
}
