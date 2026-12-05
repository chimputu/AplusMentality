import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createRateLimit, releaseDailyQuota, releaseMaterialStorage, reserveDailyQuota, reserveMaterialStorage } from '@/lib/rate-limit';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { authorizeMaterialUpload } from '@/lib/materials/permissions';
import { getMaterialDailyQuota, getMaterialStorageHeadroom } from '@/lib/materials/quota';
import { sanitizeMaterialFileName, uploadIntentSchema } from '@/lib/materials/schemas';
import { abortPrivateMultipartUpload, createPrivateMultipartUpload } from '@/lib/materials/storage';

const intentLimiter = createRateLimit({ maxRequests: 10, windowMs: 60_000, prefix: 'material-intent' });
const UPLOAD_INTENT_TTL_MS = 24 * 60 * 60 * 1000;

export async function POST(request: NextRequest) {
  const auth = await getAuthUser(['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN']);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let quotaReserved = false;
  let storageReserved = false;
  let multipartUploadId: string | null = null;
  let storageAccountId: string | null = null;
  let objectKey: string | null = null;
  let requestSize = 0;

  try {
    const rateLimit = await intentLimiter(auth.user.clerkId);
    if (!rateLimit.allowed) {
      return NextResponse.json({ error: 'Too many upload intents. Try again later.' }, { status: 429 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }

    const parsed = uploadIntentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid upload metadata.', details: parsed.error.issues }, { status: 400 });
    }

    const input = parsed.data;
    requestSize = input.sizeBytes;
    const permission = await authorizeMaterialUpload(auth.user, input);
    if (!permission.allowed) return NextResponse.json({ error: permission.reason }, { status: 403 });

    const roleQuota = getMaterialDailyQuota(auth.user.role);
    if (requestSize > roleQuota.maxFileBytes) {
      return NextResponse.json({ error: 'File exceeds the upload limit for your role.' }, { status: 413 });
    }

    const headroomBytes = getMaterialStorageHeadroom();
    storageAccountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID ?? null;
    if (!storageAccountId) return NextResponse.json({ error: 'Private storage is unavailable.' }, { status: 503 });

    const dailyQuota = await reserveDailyQuota(auth.user.clerkId, requestSize, {
      maxBytes: roleQuota.maxDailyBytes,
      maxFiles: roleQuota.maxDailyFiles,
    });
    if (!dailyQuota.allowed) {
      return NextResponse.json({ error: 'Your daily upload quota has been reached.' }, { status: 429 });
    }
    quotaReserved = true;

    storageReserved = await reserveMaterialStorage(storageAccountId, requestSize, headroomBytes);
    if (!storageReserved) {
      await releaseDailyQuota(auth.user.clerkId, requestSize);
      quotaReserved = false;
      return NextResponse.json({ error: 'Free storage headroom is exhausted.' }, { status: 507 });
    }

    const newObjectKey = `learning-materials/quarantine/${permission.institutionId ?? 'global'}/${randomUUID()}`;
    objectKey = newObjectKey;
    const newMultipartUploadId = await createPrivateMultipartUpload(newObjectKey, input.mimeType);
    multipartUploadId = newMultipartUploadId;

    const created = await prisma.$transaction(async (transaction) => {
      const material = await transaction.material.create({
        data: {
          title: input.title,
          description: input.description ?? null,
          type: input.type,
          status: 'PENDING_REVIEW',
          visibility: input.visibility,
          uploaderId: auth.user.clerkId,
          institutionId: permission.institutionId,
          programmeId: permission.programmeId,
          courseId: input.courseId ?? null,
          year: input.year ?? null,
          week: input.week ?? null,
          rightsToShare: true,
          selectedStudents: input.visibility === 'SELECTED_STUDENTS' ? {
            create: [...new Set(input.selectedStudentIds)].map((studentId) => ({
              studentId,
              institutionId: permission.institutionId,
            })),
          } : undefined,
        },
      });

      const file = await transaction.materialFile.create({
        data: {
          materialId: material.id,
          institutionId: permission.institutionId,
          version: 1,
          objectKey: newObjectKey,
          multipartUploadId: newMultipartUploadId,
          originalName: sanitizeMaterialFileName(input.fileName),
          mimeType: input.mimeType,
          sizeBytes: BigInt(requestSize),
          fileState: 'QUARANTINED',
          uploadState: 'INITIATED',
          createdById: auth.user.clerkId,
          expiresAt: new Date(Date.now() + UPLOAD_INTENT_TTL_MS),
        },
      });

      for (const tagName of [...new Set(input.tags.map((tag) => tag.toLocaleLowerCase()))]) {
        let tag = await transaction.tag.findFirst({
          where: { institutionId: permission.institutionId, normalized: tagName },
          select: { id: true },
        });
        if (!tag) {
          tag = await transaction.tag.create({
            data: { name: tagName, normalized: tagName, institutionId: permission.institutionId },
            select: { id: true },
          });
        }
        await transaction.materialTag.create({
          data: { materialId: material.id, tagId: tag.id, institutionId: permission.institutionId },
        });
      }

      await writeSecurityAuditEvent(transaction, {
        actorId: auth.user.clerkId,
        tenantId: permission.institutionId,
        action: 'material.upload.created',
        entityType: 'material',
        entityId: material.id,
      });

      return { materialId: material.id, uploadId: file.id };
    });

    return NextResponse.json({ ...created, partSizeBytes: 8 * 1024 * 1024, status: 'PENDING_REVIEW' }, { status: 201 });
  } catch {
    if (multipartUploadId && objectKey && storageAccountId) {
      try {
        await abortPrivateMultipartUpload(objectKey, multipartUploadId);
      } catch {
        // Quota reservations remain held if cleanup cannot confirm the abort.
      }
    }
    if (quotaReserved) {
      try {
        await releaseDailyQuota(auth.user.clerkId, requestSize);
      } catch {
        // Fail closed; a reserved quota is safer than an untracked upload.
      }
    }
    if (storageReserved && storageAccountId) {
      try {
        await releaseMaterialStorage(storageAccountId, requestSize);
      } catch {
        // Fail closed; a reserved storage budget is safer than an untracked object.
      }
    }
    return NextResponse.json({ error: 'Upload intent could not be created.' }, { status: 503 });
  }
}