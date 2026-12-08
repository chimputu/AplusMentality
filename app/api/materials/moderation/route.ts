import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { materialModerationQuerySchema } from '@/lib/materials/schemas';
import { buildMaterialModerationWhere, resolveMaterialModerationScope } from '@/lib/materials/moderation-scope';

const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

export async function GET(request: NextRequest) {
  const auth = await getAuthUser(['LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStoreHeaders });

  const parsed = materialModerationQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid moderation filters.' }, { status: 400, headers: noStoreHeaders });
  const scope = resolveMaterialModerationScope(auth.user, parsed.data.scope, parsed.data.institutionId);
  if (!scope) return NextResponse.json({ error: 'A valid moderation scope is required.' }, { status: 403, headers: noStoreHeaders });

  try {
    const items = await prisma.material.findMany({
      where: {
        AND: [
          buildMaterialModerationWhere(auth.user, scope.scope, scope.institutionId),
          { status: parsed.data.status, deletedAt: null },
        ],
      },
      select: {
        id: true,
        title: true,
        description: true,
        type: true,
        status: true,
        visibility: true,
        year: true,
        week: true,
        rejectionReason: true,
        externalUrl: true,
        createdAt: true,
        course: { select: { id: true, code: true, title: true } },
        uploader: { select: { role: true } },
        files: {
          orderBy: { version: 'desc' },
          take: 1,
          select: { id: true, originalName: true, mimeType: true, sizeBytes: true, fileState: true, uploadState: true },
        },
      },
      orderBy: { createdAt: 'asc' },
      skip: (parsed.data.page - 1) * parsed.data.limit,
      take: parsed.data.limit,
    });

    return NextResponse.json({ items: items.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
      uploaderRole: item.uploader?.role ?? null,
      uploader: undefined,
      files: item.files.map((file) => ({ ...file, sizeBytes: Number(file.sizeBytes) })),
    })) }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Moderation queue is unavailable.' }, { status: 503, headers: noStoreHeaders });
  }
}