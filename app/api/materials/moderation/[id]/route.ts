import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { materialModerationActionSchema } from '@/lib/materials/schemas';
import { moderateMaterial } from '@/lib/materials/moderation-service';
import { resolveMaterialModerationScope } from '@/lib/materials/moderation-scope';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
    return NextResponse.json({ error: 'Invalid moderation action.' }, { status: 400, headers: noStoreHeaders });
  }
  const parsed = materialModerationActionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid moderation action.' }, { status: 400, headers: noStoreHeaders });

  try {
    const { id } = await params;
    const result = await moderateMaterial(auth.user, id, parsed.data, scope);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status, headers: noStoreHeaders });
    return NextResponse.json({ updated: true }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Moderation action could not be completed.' }, { status: 503, headers: noStoreHeaders });
  }
}