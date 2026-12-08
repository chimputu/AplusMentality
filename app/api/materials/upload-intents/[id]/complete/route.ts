import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { releaseDailyQuota, releaseMaterialStorage } from '@/lib/rate-limit';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { completeUploadSchema, validateMaterialFileMagic } from '@/lib/materials/schemas';
import {
  completePrivateMultipartUpload,
  deletePrivateObject,
  expectedUploadPartCount,
  getPrivateObjectPrefix,
  getPrivateObjectSize,
} from '@/lib/materials/storage';
import { isMaterialScannerConfigured } from '@/lib/materials/scanner';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isMaterialScannerConfigured()) {
    return NextResponse.json({ error: 'Secure file scanning is not configured.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
  const parsed = completeUploadSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid multipart completion data.' }, { status: 400 });

  try {
    const { id } = await params;
    const file = await prisma.materialFile.findUnique({
      where: { id },
      select: {
        id: true,
        objectKey: true,
        multipartUploadId: true,
        sizeBytes: true,
        originalName: true,
        mimeType: true,
        uploadState: true,
        fileState: true,
        createdById: true,
        createdAt: true,
        expiresAt: true,
        institutionId: true,
        material: { select: { id: true, uploaderId: true } },
      },
    });

    if (!file || file.createdById !== auth.user.clerkId || file.material.uploaderId !== auth.user.clerkId) {
      return NextResponse.json({ error: 'Upload not found.' }, { status: 404 });
    }
    if (file.uploadState === 'COMPLETED' && file.fileState === 'QUARANTINED') {
      return NextResponse.json({ status: 'QUARANTINED', scannerConfigured: isMaterialScannerConfigured() }, { status: 202 });
    }
    if (file.uploadState !== 'INITIATED' || !file.multipartUploadId) {
      return NextResponse.json({ error: 'Upload cannot be completed.' }, { status: 409 });
    }
    if (file.expiresAt && file.expiresAt <= new Date()) {
      return NextResponse.json({ error: 'Upload intent has expired.' }, { status: 410 });
    }

    const sizeBytes = Number(file.sizeBytes);
    const parts = parsed.data.parts.toSorted((a, b) => a.partNumber - b.partNumber);
    if (parts.length !== expectedUploadPartCount(sizeBytes) || parts.some((part, index) => part.partNumber !== index + 1)) {
      return NextResponse.json({ error: 'All upload parts are required in order.' }, { status: 400 });
    }

    let storedSize = await getPrivateObjectSize(file.objectKey);
    if (storedSize === null) {
      await completePrivateMultipartUpload(file.objectKey, file.multipartUploadId, parts.map((part) => ({
        PartNumber: part.partNumber,
        ETag: part.etag,
      })));
      storedSize = await getPrivateObjectSize(file.objectKey);
    }

    const signatureMatches = storedSize === sizeBytes
      && validateMaterialFileMagic(file.originalName, file.mimeType, await getPrivateObjectPrefix(file.objectKey));

    if (!signatureMatches) {
      await deletePrivateObject(file.objectKey);
      const rejectionReason = storedSize !== sizeBytes
        ? 'Uploaded file size could not be verified.'
        : 'File content did not match its declared type.';
      await prisma.$transaction(async (transaction) => {
        await transaction.materialFile.update({
          where: { id: file.id },
          data: { uploadState: 'ABORTED', fileState: 'ERROR', multipartUploadId: null },
        });
        await transaction.material.update({
          where: { id: file.material.id },
          data: { status: 'REJECTED', rejectionReason },
        });
        await writeSecurityAuditEvent(transaction, {
          actorId: auth.user.clerkId,
          tenantId: file.institutionId,
          action: 'material.upload.aborted',
          entityType: 'material_file',
          entityId: file.id,
        });
      });
      await Promise.all([
        releaseDailyQuota(auth.user.clerkId, sizeBytes, file.createdAt),
        process.env.CLOUDFLARE_R2_ACCOUNT_ID
          ? releaseMaterialStorage(process.env.CLOUDFLARE_R2_ACCOUNT_ID, file.objectKey)
          : Promise.resolve(),
      ]);
      return NextResponse.json({ error: 'Uploaded file failed integrity validation.' }, { status: 400 });
    }

    await prisma.$transaction(async (transaction) => {
      await transaction.materialFile.update({
        where: { id: file.id },
        data: { uploadState: 'COMPLETED', fileState: 'QUARANTINED', multipartUploadId: null, expiresAt: null },
      });
      await writeSecurityAuditEvent(transaction, {
        actorId: auth.user.clerkId,
        tenantId: file.institutionId,
        action: 'material.upload.completed',
        entityType: 'material_file',
        entityId: file.id,
      });
    });

    return NextResponse.json({ status: 'QUARANTINED', scannerConfigured: isMaterialScannerConfigured() }, { status: 202 });
  } catch {
    return NextResponse.json({ error: 'Upload could not be verified. The file remains unavailable.' }, { status: 503 });
  }
}