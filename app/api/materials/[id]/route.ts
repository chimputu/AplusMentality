import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { releaseMaterialStorage } from '@/lib/rate-limit';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { getAllowlistedEmbedUrl, pendingMaterialEditSchema } from '@/lib/materials/schemas';
import { abortPrivateMultipartUpload, deletePrivateObject } from '@/lib/materials/storage';
import { buildMaterialVisibilityWhere } from '@/lib/materials/visibility';

type RouteContext = { params: Promise<{ id: string }> };
const noStoreHeaders = { 'Cache-Control': 'private, no-store, max-age=0' };

function belongsToTenant(role: string, institutionId: string | null, materialInstitutionId: string | null): boolean {
  if (role === 'SUPER_ADMIN') return true;
  return Boolean(institutionId && materialInstitutionId === institutionId);
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const auth = await getAuthUser();
    const { id } = await params;
    const material = await prisma.material.findFirst({
      where: { AND: [buildMaterialVisibilityWhere(auth?.user ?? null), { id }] },
      select: {
        id: true,
        title: true,
        description: true,
        type: true,
        status: true,
        visibility: true,
        year: true,
        week: true,
        externalUrl: true,
        createdAt: true,
        course: { select: { id: true, code: true, title: true } },
        tags: { select: { tag: { select: { id: true, name: true } } } },
        files: {
          where: { fileState: 'CLEAN', uploadState: 'COMPLETED' },
          orderBy: { version: 'desc' },
          take: 1,
          select: { id: true, originalName: true, mimeType: true, sizeBytes: true, version: true },
        },
        bookmarks: { where: { userId: auth?.user.clerkId ?? '' }, select: { id: true }, take: 1 },
        progress: { where: { userId: auth?.user.clerkId ?? '' }, select: { pageNumber: true, positionSeconds: true }, take: 1 },
      },
    });
    if (!material) return NextResponse.json({ error: 'Material not found.' }, { status: 404, headers: noStoreHeaders });

    const file = material.files[0];
    return NextResponse.json({
      id: material.id,
      title: material.title,
      description: material.description,
      type: material.type,
      status: material.status,
      visibility: material.visibility,
      year: material.year,
      week: material.week,
      externalUrl: material.externalUrl ? getAllowlistedEmbedUrl(material.externalUrl) : null,
      createdAt: material.createdAt.toISOString(),
      course: material.course,
      tags: material.tags.map(({ tag }) => tag),
      file: file ? { ...file, sizeBytes: Number(file.sizeBytes) } : null,
      isBookmarked: material.bookmarks.length > 0,
      progress: material.progress[0] ?? null,
    }, { headers: noStoreHeaders });
  } catch {
    return NextResponse.json({ error: 'Material could not be loaded.' }, { status: 503, headers: noStoreHeaders });
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const parsed = pendingMaterialEditSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid material changes.' }, { status: 400 });

  try {
    const { id } = await params;
    const material = await prisma.material.findUnique({
      where: { id },
      select: { id: true, uploaderId: true, institutionId: true, status: true, deletedAt: true },
    });
    if (!material || material.uploaderId !== auth.user.clerkId || !belongsToTenant(auth.user.role, auth.user.institutionId, material.institutionId)) {
      return NextResponse.json({ error: 'Material not found.' }, { status: 404 });
    }
    if (material.status !== 'PENDING_REVIEW' || material.deletedAt) {
      return NextResponse.json({ error: 'Only your pending materials can be edited.' }, { status: 409 });
    }

    const updated = await prisma.$transaction(async (transaction) => {
      if (parsed.data.tags) {
        await transaction.materialTag.deleteMany({ where: { materialId: material.id } });
        for (const tagName of [...new Set(parsed.data.tags.map((tag) => tag.toLocaleLowerCase()))]) {
          let tag = await transaction.tag.findFirst({
            where: { institutionId: material.institutionId, normalized: tagName },
            select: { id: true },
          });
          if (!tag) {
            tag = await transaction.tag.create({
              data: { name: tagName, normalized: tagName, institutionId: material.institutionId },
              select: { id: true },
            });
          }
          await transaction.materialTag.create({
            data: { materialId: material.id, tagId: tag.id, institutionId: material.institutionId },
          });
        }
      }

      const changed = await transaction.material.updateMany({
        where: {
          id: material.id,
          uploaderId: auth.user.clerkId,
          institutionId: material.institutionId,
          status: 'PENDING_REVIEW',
          deletedAt: null,
        },
        data: {
          ...(parsed.data.title !== undefined && { title: parsed.data.title }),
          ...(parsed.data.description !== undefined && { description: parsed.data.description }),
          ...(parsed.data.year !== undefined && { year: parsed.data.year }),
          ...(parsed.data.week !== undefined && { week: parsed.data.week }),
        },
      });
      if (changed.count !== 1) throw new Error('Pending material changed before the update completed.');
      return transaction.material.findUniqueOrThrow({
        where: { id: material.id },
        select: { id: true, title: true, status: true },
      });
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: 'Material could not be updated.' }, { status: 503 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const material = await prisma.material.findUnique({
      where: { id },
      select: {
        id: true,
        uploaderId: true,
        institutionId: true,
        status: true,
        deletedAt: true,
        files: {
          select: {
            id: true,
            objectKey: true,
            multipartUploadId: true,
            uploadState: true,
            sizeBytes: true,
            createdAt: true,
          },
        },
      },
    });
    if (!material || material.uploaderId !== auth.user.clerkId || !belongsToTenant(auth.user.role, auth.user.institutionId, material.institutionId)) {
      return NextResponse.json({ error: 'Material not found.' }, { status: 404 });
    }
    if (material.deletedAt) return NextResponse.json({ status: 'WITHDRAWN' });
    if (material.status !== 'PENDING_REVIEW' && material.status !== 'ARCHIVED') {
      return NextResponse.json({ error: 'Only your pending materials can be withdrawn.' }, { status: 409 });
    }

    if (material.status === 'PENDING_REVIEW') {
      const claimed = await prisma.$transaction(async (transaction) => {
        const changed = await transaction.material.updateMany({
          where: {
            id: material.id,
            uploaderId: auth.user.clerkId,
            institutionId: material.institutionId,
            status: 'PENDING_REVIEW',
            deletedAt: null,
          },
          data: { status: 'ARCHIVED' },
        });
        if (changed.count !== 1) return false;
        await writeSecurityAuditEvent(transaction, {
          actorId: auth.user.clerkId,
          tenantId: material.institutionId,
          action: 'material.deleted',
          entityType: 'material',
          entityId: material.id,
        });
        return true;
      });
      if (!claimed) return NextResponse.json({ error: 'Material is no longer pending review.' }, { status: 409 });
    }

    await Promise.all(material.files.map(async (file) => {
      if (file.uploadState === 'INITIATED' && file.multipartUploadId) {
        await abortPrivateMultipartUpload(file.objectKey, file.multipartUploadId);
      } else if (file.uploadState === 'COMPLETED') {
        await deletePrivateObject(file.objectKey);
      }
    }));

    const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
    const reservations = material.files.filter((file) => file.uploadState !== 'ABORTED');
    if (accountId) await Promise.all(reservations.map((file) => releaseMaterialStorage(accountId, file.objectKey)));

    await prisma.$transaction(async (transaction) => {
      await transaction.materialFile.updateMany({
        where: { materialId: material.id },
        data: { uploadState: 'ABORTED', fileState: 'ERROR', multipartUploadId: null, expiresAt: null },
      });
      await transaction.material.updateMany({
        where: { id: material.id, uploaderId: auth.user.clerkId, status: 'ARCHIVED', deletedAt: null },
        data: { deletedAt: new Date() },
      });
    });

    return NextResponse.json({ status: 'WITHDRAWN' });
  } catch {
    return NextResponse.json({ error: 'Material could not be withdrawn.' }, { status: 503 });
  }
}
