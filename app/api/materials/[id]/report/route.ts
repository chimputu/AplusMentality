import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createRateLimit } from '@/lib/rate-limit';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { materialReportSchema } from '@/lib/materials/schemas';
import { buildMaterialVisibilityWhere } from '@/lib/materials/visibility';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };
const reportLimiter = createRateLimit({ maxRequests: 5, windowMs: 60 * 60 * 1000, prefix: 'material-report' });

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });

  try {
    const rateLimit = await reportLimiter(auth.user.clerkId);
    if (!rateLimit.allowed) return NextResponse.json({ error: 'Report limit reached. Try again later.' }, { status: 429, headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Report service is unavailable.' }, { status: 503, headers: noStoreHeaders });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid report.' }, { status: 400, headers: noStoreHeaders });
  }
  const parsed = materialReportSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid report.' }, { status: 400, headers: noStoreHeaders });

  try {
    const { id } = await params;
    const material = await prisma.material.findFirst({
      where: { AND: [buildMaterialVisibilityWhere(auth.user), { id, deletedAt: null }] },
      select: { id: true, institutionId: true },
    });
    if (!material) return NextResponse.json({ error: 'Material not found.' }, { status: 404, headers: noStoreHeaders });

    const report = await prisma.$transaction(async (transaction) => {
      const created = await transaction.materialReport.create({
        data: {
          materialId: material.id,
          reporterId: auth.user.clerkId,
          institutionId: material.institutionId ?? auth.user.institutionId,
          reason: parsed.data.reason,
          details: parsed.data.details ?? null,
        },
        select: { id: true, status: true, createdAt: true },
      });
      await writeSecurityAuditEvent(transaction, {
        actorId: auth.user.clerkId,
        tenantId: material.institutionId,
        action: 'material.report.created',
        entityType: 'material_report',
        entityId: created.id,
      });
      return created;
    });
    return NextResponse.json({ ...report, createdAt: report.createdAt.toISOString() }, { status: 201, headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Report could not be submitted.' }, { status: 503, headers: noStoreHeaders });
  }
}