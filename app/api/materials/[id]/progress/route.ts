import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { buildMaterialVisibilityWhere } from '@/lib/materials/visibility';
import { materialProgressSchema } from '@/lib/materials/schemas';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid progress data.' }, { status: 400, headers: noStoreHeaders });
  }
  const parsed = materialProgressSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid progress data.' }, { status: 400, headers: noStoreHeaders });

  try {
    const { id } = await params;
    const material = await prisma.material.findFirst({
      where: { AND: [buildMaterialVisibilityWhere(auth.user), { id }] },
      select: { id: true, institutionId: true },
    });
    if (!material) return NextResponse.json({ error: 'Material not found.' }, { status: 404, headers: noStoreHeaders });

    const progress = await prisma.materialProgress.upsert({
      where: { materialId_userId: { materialId: id, userId: auth.user.clerkId } },
      create: {
        materialId: id,
        userId: auth.user.clerkId,
        institutionId: material.institutionId ?? auth.user.institutionId,
        pageNumber: parsed.data.pageNumber ?? null,
        positionSeconds: parsed.data.positionSeconds ?? null,
      },
      update: {
        pageNumber: parsed.data.pageNumber ?? null,
        positionSeconds: parsed.data.positionSeconds ?? null,
      },
      select: { pageNumber: true, positionSeconds: true, updatedAt: true },
    });
    return NextResponse.json(progress, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Progress could not be saved.' }, { status: 503, headers: noStoreHeaders });
  }
}