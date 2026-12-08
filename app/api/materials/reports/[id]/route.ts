import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { materialReportReviewSchema } from '@/lib/materials/schemas';
import { buildMaterialModerationWhere, resolveMaterialModerationScope } from '@/lib/materials/moderation-scope';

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
    return NextResponse.json({ error: 'Invalid report action.' }, { status: 400, headers: noStoreHeaders });
  }
  const parsed = materialReportReviewSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid report action.' }, { status: 400, headers: noStoreHeaders });

  try {
    const { id } = await params;
    const where = {
      id,
      material: { is: buildMaterialModerationWhere(auth.user, scope.scope, scope.institutionId) },
    };
    const report = await prisma.materialReport.findFirst({ where, select: { id: true, institutionId: true } });
    if (!report) return NextResponse.json({ error: 'Report not found.' }, { status: 404, headers: noStoreHeaders });

    await prisma.$transaction(async (transaction) => {
      const updated = await transaction.materialReport.updateMany({
        where: { ...where, status: 'OPEN' },
        data: { status: parsed.data.status, reviewerId: auth.user.clerkId, reviewedAt: new Date() },
      });
      if (updated.count !== 1) throw new Error('Report is no longer open.');
      await writeSecurityAuditEvent(transaction, {
        actorId: auth.user.clerkId,
        tenantId: report.institutionId,
        action: 'material.report.reviewed',
        entityType: 'material_report',
        entityId: report.id,
      });
    });
    return NextResponse.json({ reviewed: true }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Report could not be updated.' }, { status: 409, headers: noStoreHeaders });
  }
}