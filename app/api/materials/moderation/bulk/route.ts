import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { materialBulkModerationSchema } from '@/lib/materials/schemas';
import { moderateMaterial } from '@/lib/materials/moderation-service';
import { resolveMaterialModerationScope } from '@/lib/materials/moderation-scope';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function POST(request: NextRequest) {
  const auth = await getAuthUser(['LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  const scope = resolveMaterialModerationScope(
    auth.user,
    request.nextUrl.searchParams.get('scope'),
    request.nextUrl.searchParams.get('institutionId'),
  );
  if (!scope) return NextResponse.json({ error: 'A valid moderation scope is required.' }, { status: 403, headers: noStoreHeaders });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid bulk action.' }, { status: 400, headers: noStoreHeaders });
  }
  const parsed = materialBulkModerationSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid bulk action.' }, { status: 400, headers: noStoreHeaders });

  const results = [];
  for (const id of parsed.data.ids) {
    try {
      results.push({ id, ...(await moderateMaterial(auth.user, id, parsed.data, scope)) });
    } catch {
      results.push({ id, ok: false, status: 503, error: 'Action could not be completed.' });
    }
  }
  return NextResponse.json({ results }, { headers: noStoreHeaders });
}