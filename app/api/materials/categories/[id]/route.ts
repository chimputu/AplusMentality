import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { materialCategoryQuerySchema } from '@/lib/materials/schemas';
import { resolveMaterialModerationScope } from '@/lib/materials/moderation-scope';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  const parsed = materialCategoryQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid category scope.' }, { status: 400, headers: noStoreHeaders });
  const scope = resolveMaterialModerationScope(auth.user, parsed.data.scope, parsed.data.institutionId);
  if (!scope) return NextResponse.json({ error: 'A valid category scope is required.' }, { status: 403, headers: noStoreHeaders });
  const institutionId = auth.role === 'SUPER_ADMIN'
    ? scope.scope === 'global' ? null : scope.institutionId ?? null
    : auth.user.institutionId;

  try {
    const { id } = await params;
    const category = await prisma.tag.findFirst({ where: { id, institutionId }, select: { id: true } });
    if (!category) return NextResponse.json({ error: 'Category not found.' }, { status: 404, headers: noStoreHeaders });
    await prisma.$transaction(async (transaction) => {
      await transaction.materialTag.deleteMany({ where: { tagId: id, institutionId } });
      const deleted = await transaction.tag.deleteMany({ where: { id, institutionId } });
      if (deleted.count !== 1) throw new Error('Category scope changed during deletion.');
      await writeSecurityAuditEvent(transaction, {
        actorId: auth.user.clerkId,
        tenantId: institutionId,
        action: 'material.category.deleted',
        entityType: 'material_category',
        entityId: id,
      });
    });
    return NextResponse.json({ deleted: true }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Category could not be deleted.' }, { status: 409, headers: noStoreHeaders });
  }
}