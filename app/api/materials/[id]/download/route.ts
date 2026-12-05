import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { buildMaterialVisibilityWhere } from '@/lib/materials/visibility';
import { sanitizeMaterialFileName } from '@/lib/materials/schemas';
import { createPrivateDownloadUrl } from '@/lib/materials/storage';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };
const INLINE_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'audio/x-wav',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/csv',
]);

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await getAuthUser();
    const { id } = await params;
    const material = await prisma.material.findFirst({
      where: { AND: [buildMaterialVisibilityWhere(auth?.user ?? null), { id }] },
      select: {
        id: true,
        institutionId: true,
        files: {
          where: { fileState: 'CLEAN', uploadState: 'COMPLETED' },
          orderBy: { version: 'desc' },
          take: 1,
          select: { objectKey: true, originalName: true, mimeType: true },
        },
      },
    });
    const file = material?.files[0];
    if (!material || !file) return NextResponse.json({ error: 'Material not found.' }, { status: 404, headers: noStoreHeaders });

    const preview = request.nextUrl.searchParams.get('mode') === 'preview';
    if (preview && !INLINE_MIME_TYPES.has(file.mimeType)) {
      return NextResponse.json({ error: 'This format is available as a download only.' }, { status: 406, headers: noStoreHeaders });
    }

    const url = await createPrivateDownloadUrl(
      file.objectKey,
      file.mimeType,
      sanitizeMaterialFileName(file.originalName),
      preview ? 'inline' : 'attachment',
    );

    if (!preview) {
      const now = new Date();
      const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
      await prisma.materialDownloadStat.upsert({
        where: { materialId_day: { materialId: material.id, day } },
        create: { materialId: material.id, institutionId: material.institutionId, day, count: 1 },
        update: { count: { increment: 1 } },
      });
    }

    return NextResponse.json({ url, expiresInSeconds: 300 }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'File access is temporarily unavailable.' }, { status: 503, headers: noStoreHeaders });
  }
}