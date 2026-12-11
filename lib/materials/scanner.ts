import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { materialScanResultSchema } from '@/lib/materials/schemas';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { canAutoPublishMaterial, type MaterialPublicationCandidate } from '@/lib/materials/publication-policy';
import { deletePrivateObject } from '@/lib/materials/storage';
import { releaseMaterialStorage } from '@/lib/rate-limit';

const MAX_WEBHOOK_AGE_SECONDS = 5 * 60;

export function isMaterialScannerConfigured(): boolean {
  return process.env.MATERIAL_SCAN_PIPELINE_READY === 'true'
    && Boolean(process.env.MATERIAL_SCAN_PROVIDER?.trim())
    && Boolean(process.env.MATERIAL_SCAN_WEBHOOK_SECRET?.trim());
}

export function verifyMaterialScanSignature(
  rawBody: string,
  timestamp: string | null,
  signature: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!timestamp || !signature || !/^\d{10}$/.test(timestamp)) return false;
  const timestampNumber = Number(timestamp);
  if (Math.abs(nowSeconds - timestampNumber) > MAX_WEBHOOK_AGE_SECONDS) return false;

  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest();
  const providedHex = signature.replace(/^sha256=/, '');
  if (!/^[a-fA-F0-9]{64}$/.test(providedHex)) return false;

  const provided = Buffer.from(providedHex, 'hex');
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export async function applyMaterialScanResult(input: unknown) {
  const result = materialScanResultSchema.parse(input);
  const priorResult = await prisma.materialFile.findUnique({
    where: { scanResultId: result.resultId },
    select: { id: true, objectKey: true, fileState: true, material: { select: { id: true } } },
  });

  if (priorResult) {
    if (priorResult.objectKey !== result.objectKey || priorResult.fileState !== result.verdict) {
      throw new Error('Conflicting scanner result.');
    }
    await applyMaterialScanOutcome(priorResult.material.id, priorResult.id, result.resultId, result.verdict);
    return { duplicate: true };
  }

  const file = await prisma.materialFile.findUnique({
    where: { objectKey: result.objectKey },
    select: { id: true, fileState: true, uploadState: true, material: { select: { id: true } } },
  });
  if (!file || file.uploadState !== 'COMPLETED' || !['QUARANTINED', 'SCANNING'].includes(file.fileState)) {
    throw new Error('Material file is not awaiting a scan result.');
  }

  try {
    const updated = await prisma.materialFile.updateMany({
      where: { id: file.id, scanResultId: null, fileState: { in: ['QUARANTINED', 'SCANNING'] } },
      data: {
        scanProvider: process.env.MATERIAL_SCAN_PROVIDER,
        scanResultId: result.resultId,
        scanCompletedAt: new Date(),
        fileState: result.verdict,
      },
    });
    if (updated.count !== 1) throw new Error('Scanner result was already processed.');
  } catch {
    const concurrentResult = await prisma.materialFile.findUnique({
      where: { scanResultId: result.resultId },
      select: { id: true, objectKey: true, fileState: true, material: { select: { id: true } } },
    });
    if (concurrentResult?.objectKey === result.objectKey && concurrentResult.fileState === result.verdict) {
      await applyMaterialScanOutcome(concurrentResult.material.id, concurrentResult.id, result.resultId, result.verdict);
      return { duplicate: true };
    }
    throw new Error('Scanner result could not be applied.');
  }

  await applyMaterialScanOutcome(file.material.id, file.id, result.resultId, result.verdict);

  return { duplicate: false };
}

async function applyMaterialScanOutcome(
  materialId: string,
  fileId: string,
  resultId: string,
  verdict: 'CLEAN' | 'INFECTED' | 'ERROR',
): Promise<void> {
  let rejectedObjectKey: string | null = null;
  await prisma.$transaction(async (transaction) => {
    const material = await transaction.material.findUnique({
      where: { id: materialId },
      select: {
        id: true,
        status: true,
        visibility: true,
        institutionId: true,
        courseId: true,
        uploaderId: true,
        files: { where: { id: fileId }, select: { fileState: true, uploadState: true, objectKey: true } },
        uploader: {
          select: {
            id: true,
            clerkId: true,
            role: true,
            institutionId: true,
            isVerifiedTutor: true,
            tutorProfile: { select: { institutionId: true, isActive: true, isVerified: true } },
          },
        },
        course: { select: { createdBy: true, programme: { select: { institutionId: true } } } },
      },
    });

    await writeSecurityAuditEvent(transaction, {
      actorId: 'system:material-scanner',
      tenantId: material?.institutionId ?? null,
      action: 'material.scan.completed',
      entityType: 'material_file',
      entityId: fileId,
      requestId: resultId,
    });
    if (!material) return;

    if (verdict === 'INFECTED' || verdict === 'ERROR') {
      rejectedObjectKey = material.files[0]?.objectKey ?? null;
      const rejected = await transaction.material.updateMany({
        where: { id: material.id, status: { in: ['DRAFT', 'PENDING_REVIEW'] } },
        data: { status: 'REJECTED', rejectionReason: 'The file did not pass security scanning.' },
      });
      if (rejected.count === 1) {
        await writeSecurityAuditEvent(transaction, {
          actorId: 'system:material-scanner',
          tenantId: material.institutionId,
          action: 'material.rejected',
          entityType: 'material',
          entityId: material.id,
          requestId: resultId,
        });
      }
      return;
    }

    const tutorProfile = material.uploader?.tutorProfile ?? null;
    let tutorCourseIds: string[] = [];
    if (material.uploader?.role === 'TUTOR' && material.courseId && material.institutionId) {
      const assignedTutor = await transaction.tutor.findFirst({
        where: {
          userId: material.uploader.id,
          institutionId: material.institutionId,
          isActive: true,
          isVerified: true,
          OR: [
            { primaryCourses: { some: { id: material.courseId } } },
            { specialties: { some: { courseId: material.courseId } } },
          ],
        },
        select: { id: true },
      });
      if (assignedTutor && tutorProfile) tutorCourseIds = [material.courseId];
    }

    const candidate: MaterialPublicationCandidate = {
      status: material.status,
      visibility: material.visibility,
      institutionId: material.institutionId,
      courseId: material.courseId,
      files: material.files,
      uploader: material.uploader ? {
        ...material.uploader,
        tutorProfile: tutorProfile ? { ...tutorProfile, courseIds: tutorCourseIds } : null,
      } : null,
      course: material.course ? {
        createdBy: material.course.createdBy,
        institutionId: material.course.programme?.institutionId ?? null,
      } : null,
    };

    if (!canAutoPublishMaterial(candidate)) return;
    const publishedAt = new Date();
    const published = await transaction.material.updateMany({
      where: {
        id: material.id,
        uploaderId: material.uploader?.clerkId,
        institutionId: material.institutionId,
        status: 'PENDING_REVIEW',
      },
      data: { status: 'PUBLISHED', rejectionReason: null, reviewedById: null, reviewedAt: publishedAt, publishedAt },
    });
    if (published.count === 1) {
      await writeSecurityAuditEvent(transaction, {
        actorId: 'system:material-scanner',
        tenantId: material.institutionId,
        action: 'material.approved',
        entityType: 'material',
        entityId: material.id,
        requestId: resultId,
      });
    }
  });

  // Rejected files: delete the quarantined object and release its storage
  // reservation so repeated infected/erroring submissions cannot exhaust R2 headroom.
  if (rejectedObjectKey) {
    await deletePrivateObject(rejectedObjectKey).catch((err) => {
      console.error('[material-scan] Failed to delete rejected object', err instanceof Error ? err.message : 'unknown');
    });
    const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
    if (accountId) {
      await releaseMaterialStorage(accountId, rejectedObjectKey).catch((err) => {
        console.error('[material-scan] Failed to release storage reservation', err instanceof Error ? err.message : 'unknown');
      });
    }
  }
}