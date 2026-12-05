import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { releaseDailyQuota, releaseMaterialStorage } from '@/lib/rate-limit';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { abortPrivateMultipartUpload } from '@/lib/materials/storage';

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const file = await prisma.materialFile.findUnique({
      where: { id },
      select: {
        id: true,
        objectKey: true,
        multipartUploadId: true,
        uploadState: true,
        sizeBytes: true,
        createdAt: true,
        institutionId: true,
        createdById: true,
        material: { select: { id: true, uploaderId: true } },
      },
    });
    if (!file || file.createdById !== auth.user.clerkId || file.material.uploaderId !== auth.user.clerkId) {
      return NextResponse.json({ error: 'Upload not found.' }, { status: 404 });
    }
    if (file.uploadState !== 'INITIATED' || !file.multipartUploadId) {
      return NextResponse.json({ error: 'Only incomplete uploads can be aborted.' }, { status: 409 });
    }

    await abortPrivateMultipartUpload(file.objectKey, file.multipartUploadId);
    await prisma.$transaction(async (transaction) => {
      await transaction.materialFile.update({
        where: { id: file.id },
        data: { uploadState: 'ABORTED', fileState: 'ERROR', multipartUploadId: null, expiresAt: null },
      });
      await transaction.material.update({
        where: { id: file.material.id },
        data: { status: 'ARCHIVED', deletedAt: new Date() },
      });
      await writeSecurityAuditEvent(transaction, {
        actorId: auth.user.clerkId,
        tenantId: file.institutionId,
        action: 'material.upload.aborted',
        entityType: 'material_file',
        entityId: file.id,
      });
    });

    const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
    await Promise.all([
      releaseDailyQuota(auth.user.clerkId, Number(file.sizeBytes), file.createdAt),
      accountId ? releaseMaterialStorage(accountId, Number(file.sizeBytes)) : Promise.resolve(),
    ]);
    return NextResponse.json({ status: 'ABORTED' });
  } catch {
    return NextResponse.json({ error: 'Upload could not be aborted.' }, { status: 503 });
  }
}