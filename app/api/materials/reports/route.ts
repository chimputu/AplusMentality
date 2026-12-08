import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { materialReportQuerySchema } from '@/lib/materials/schemas';
import { buildMaterialModerationWhere, resolveMaterialModerationScope } from '@/lib/materials/moderation-scope';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function GET(request: NextRequest) {
  const auth = await getAuthUser(['LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  const parsed = materialReportQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid report filters.' }, { status: 400, headers: noStoreHeaders });
  const scope = resolveMaterialModerationScope(auth.user, parsed.data.scope, parsed.data.institutionId);
  if (!scope) return NextResponse.json({ error: 'A valid moderation scope is required.' }, { status: 403, headers: noStoreHeaders });

  try {
    const reports = await prisma.materialReport.findMany({
      where: {
        status: parsed.data.status,
        material: { is: buildMaterialModerationWhere(auth.user, scope.scope, scope.institutionId) },
      },
      select: {
        id: true,
        reason: true,
        details: true,
        status: true,
        createdAt: true,
        material: { select: { id: true, title: true, status: true, course: { select: { code: true, title: true } } } },
      },
      orderBy: { createdAt: 'asc' },
      skip: (parsed.data.page - 1) * parsed.data.limit,
      take: parsed.data.limit,
    });
    return NextResponse.json({ items: reports.map((report) => ({ ...report, createdAt: report.createdAt.toISOString() })) }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Reports are unavailable.' }, { status: 503, headers: noStoreHeaders });
  }
}