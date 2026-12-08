import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { materialCategoryQuerySchema, materialCategorySchema } from '@/lib/materials/schemas';
import { resolveMaterialModerationScope } from '@/lib/materials/moderation-scope';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

function categoryInstitutionId(role: string, institutionId: string | null, scope: { scope?: 'global' | 'institution'; institutionId?: string }): string | null {
  if (role !== 'SUPER_ADMIN') return institutionId;
  return scope.scope === 'global' ? null : scope.institutionId ?? null;
}

export async function GET(request: NextRequest) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  const parsed = materialCategoryQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid category scope.' }, { status: 400, headers: noStoreHeaders });
  const scope = resolveMaterialModerationScope(auth.user, parsed.data.scope, parsed.data.institutionId);
  if (!scope) return NextResponse.json({ error: 'A valid category scope is required.' }, { status: 403, headers: noStoreHeaders });

  try {
    const categories = await prisma.tag.findMany({
      where: { institutionId: categoryInstitutionId(auth.role, auth.user.institutionId, scope) },
      select: { id: true, name: true, createdAt: true },
      orderBy: { name: 'asc' },
      take: 200,
    });
    return NextResponse.json({ items: categories.map((category) => ({ ...category, createdAt: category.createdAt.toISOString() })) }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Categories are unavailable.' }, { status: 503, headers: noStoreHeaders });
  }
}

export async function POST(request: NextRequest) {
  const auth = await getAuthUser(['ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  const scope = resolveMaterialModerationScope(
    auth.user,
    request.nextUrl.searchParams.get('scope'),
    request.nextUrl.searchParams.get('institutionId'),
  );
  if (!scope) return NextResponse.json({ error: 'A valid category scope is required.' }, { status: 403, headers: noStoreHeaders });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid category.' }, { status: 400, headers: noStoreHeaders });
  }
  const parsed = materialCategorySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid category.' }, { status: 400, headers: noStoreHeaders });
  const institutionId = categoryInstitutionId(auth.role, auth.user.institutionId, scope);
  const normalized = parsed.data.name.toLowerCase();

  try {
    const category = await prisma.$transaction(async (transaction) => {
      const existing = await transaction.tag.findFirst({ where: { institutionId, normalized }, select: { id: true, name: true } });
      if (existing) return existing;
      const created = await transaction.tag.create({
        data: { name: parsed.data.name, normalized, institutionId },
        select: { id: true, name: true },
      });
      await writeSecurityAuditEvent(transaction, {
        actorId: auth.user.clerkId,
        tenantId: institutionId,
        action: 'material.category.created',
        entityType: 'material_category',
        entityId: created.id,
      });
      return created;
    });
    return NextResponse.json(category, { status: 201, headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Category could not be created.' }, { status: 409, headers: noStoreHeaders });
  }
}