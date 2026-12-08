import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createPrivateDownloadUrl } from '@/lib/materials/storage';
import { buildMaterialModerationWhere, resolveMaterialModerationScope } from '@/lib/materials/moderation-scope';

const noStoreHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Referrer-Policy': 'no-referrer',
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(['LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });
  const scope = resolveMaterialModerationScope(
    auth.user,
    request.nextUrl.searchParams.get('scope'),
    request.nextUrl.searchParams.get('institutionId'),
  );
  if (!scope) return NextResponse.json({ error: 'A valid moderation scope is required.' }, { status: 403, headers: noStoreHeaders });

  try {
    const { id } = await params;
    const material = await prisma.material.findFirst({
      where: {
        AND: [
          buildMaterialModerationWhere(auth.user, scope.scope, scope.institutionId),
          { id, status: { in: ['PENDING_REVIEW', 'PUBLISHED'] }, deletedAt: null },
        ],
      },
      select: {
        uploader: { select: { role: true } },
        files: {
          where: { fileState: 'CLEAN', uploadState: 'COMPLETED' },
          orderBy: { version: 'desc' },
          take: 1,
          select: { objectKey: true, originalName: true, mimeType: true },
        },
      },
    });
    if (!material || (auth.role === 'LECTURER' && !['STUDENT', 'TUTOR'].includes(material.uploader?.role ?? ''))) {
      return NextResponse.json({ error: 'Material not found.' }, { status: 404, headers: noStoreHeaders });
    }
    const file = material.files[0];
    if (!file) return NextResponse.json({ error: 'No clean file is available for review.' }, { status: 404, headers: noStoreHeaders });
    const disposition = file.mimeType.startsWith('application/pdf') || file.mimeType.startsWith('image/') || file.mimeType.startsWith('text/')
      ? 'inline'
      : 'attachment';
    const url = await createPrivateDownloadUrl(file.objectKey, file.mimeType, file.originalName, disposition);
    return NextResponse.redirect(url, { status: 302, headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Review file is unavailable.' }, { status: 503, headers: noStoreHeaders });
  }
}