// Sweeper for expired/abandoned multipart material uploads.
//
// MaterialFile rows in INITIATED state hold a global R2 storage reservation
// (and consume the uploader's daily quota). Nothing released those
// reservations when an intent expired unused, eventually exhausting shared
// headroom for everyone. This pass aborts the multipart upload, marks the
// file ABORTED (archiving a v1 draft material, mirroring the DELETE abort
// endpoint), writes an audit event, and releases both reservations.

import { prisma } from '@/lib/prisma';
import { releaseDailyQuota, releaseMaterialStorage } from '@/lib/rate-limit';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { abortPrivateMultipartUpload } from '@/lib/materials/storage';

export interface CleanupResult {
  scanned: number;
  aborted: number;
  failed: number;
}

export async function cleanupExpiredMaterialUploads(limit = 100): Promise<CleanupResult> {
  const expired = await prisma.materialFile.findMany({
    where: {
      uploadState: 'INITIATED',
      expiresAt: { lt: new Date() },
    },
    select: {
      id: true,
      version: true,
      objectKey: true,
      multipartUploadId: true,
      sizeBytes: true,
      createdAt: true,
      createdById: true,
      institutionId: true,
      material: { select: { id: true } },
    },
    orderBy: { expiresAt: 'asc' },
    take: Math.min(Math.max(limit, 1), 500),
  });

  let aborted = 0;
  let failed = 0;
  const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;

  for (const file of expired) {
    try {
      if (file.multipartUploadId) {
        await abortPrivateMultipartUpload(file.objectKey, file.multipartUploadId).catch((err) => {
          console.error('[material-cleanup] Multipart abort failed (continuing):', file.id, err instanceof Error ? err.message : 'unknown');
        });
      }

      const changed = await prisma.$transaction(async (transaction) => {
        const updated = await transaction.materialFile.updateMany({
          where: { id: file.id, uploadState: 'INITIATED' },
          data: { uploadState: 'ABORTED', fileState: 'ERROR', multipartUploadId: null, expiresAt: null },
        });
        if (updated.count !== 1) return false;
        if (file.version === 1) {
          await transaction.material.updateMany({
            where: { id: file.material.id, status: 'PENDING_REVIEW', deletedAt: null },
            data: { status: 'ARCHIVED', deletedAt: new Date() },
          });
        }
        await writeSecurityAuditEvent(transaction, {
          actorId: 'system:material-upload-cleanup',
          tenantId: file.institutionId,
          action: 'material.upload.aborted',
          entityType: 'material_file',
          entityId: file.id,
        });
        return true;
      });

      if (!changed) continue; // concurrently completed/aborted elsewhere

      await Promise.all([
        releaseDailyQuota(file.createdById, Number(file.sizeBytes), file.createdAt).catch((err) => {
          console.error('[material-cleanup] Daily quota release failed:', file.id, err instanceof Error ? err.message : 'unknown');
        }),
        accountId
          ? releaseMaterialStorage(accountId, file.objectKey).catch((err) => {
              console.error('[material-cleanup] Storage release failed:', file.id, err instanceof Error ? err.message : 'unknown');
            })
          : Promise.resolve(),
      ]);
      aborted += 1;
    } catch (err) {
      failed += 1;
      console.error('[material-cleanup] Failed to clean file:', file.id, err instanceof Error ? err.message : 'unknown');
    }
  }

  return { scanned: expired.length, aborted, failed };
}
