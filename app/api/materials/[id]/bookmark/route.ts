import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { buildMaterialVisibilityWhere } from '@/lib/materials/visibility';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function PUT(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });

  try {
    const { id } = await params;
    const material = await prisma.material.findFirst({
      where: { AND: [buildMaterialVisibilityWhere(auth.user), { id }] },
      select: { id: true, institutionId: true },
    });
    if (!material) return NextResponse.json({ error: 'Material not found.' }, { status: 404, headers: noStoreHeaders });

    await prisma.materialBookmark.upsert({
      where: { materialId_userId: { materialId: id, userId: auth.user.clerkId } },
      create: {
        materialId: id,
        userId: auth.user.clerkId,
        institutionId: material.institutionId ?? auth.user.institutionId,
      },
      update: {},
    });
    return NextResponse.json({ bookmarked: true }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Bookmark could not be saved.' }, { status: 503, headers: noStoreHeaders });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });

  try {
    const { id } = await params;
    await prisma.materialBookmark.deleteMany({ where: { materialId: id, userId: auth.user.clerkId } });
    return NextResponse.json({ bookmarked: false }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Bookmark could not be removed.' }, { status: 503, headers: noStoreHeaders });
  }
}