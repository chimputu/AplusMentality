import { prisma } from '@/lib/prisma';
import { releaseMaterialStorage } from '@/lib/rate-limit';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { getAllowlistedEmbedUrl } from '@/lib/materials/schemas';
import { abortPrivateMultipartUpload, deletePrivateObject } from '@/lib/materials/storage';
import { buildMaterialModerationWhere, type MaterialModerator } from '@/lib/materials/moderation-scope';

export type MaterialModerationAction = 'APPROVE' | 'REJECT' | 'UNPUBLISH' | 'DELETE' | 'CHANGE_VISIBILITY';
export type MaterialModerationScope = { scope?: 'global' | 'institution'; institutionId?: string };

export async function moderateMaterial(
  moderator: MaterialModerator,
  id: string,
  input: { action: MaterialModerationAction; reason?: string; visibility?: string },
  scope?: MaterialModerationScope,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const where = {
    AND: [buildMaterialModerationWhere(moderator, scope?.scope, scope?.institutionId), { id, deletedAt: null }],
  };
  const material = await prisma.material.findFirst({
    where,
    select: {
      id: true,
      title: true,
      status: true,
      visibility: true,
      institutionId: true,
      courseId: true,
      externalUrl: true,
      uploaderId: true,
      uploader: { select: { role: true } },
      selectedStudents: { select: { id: true } },
      files: {
        select: {
          id: true,
          objectKey: true,
          multipartUploadId: true,
          uploadState: true,
          fileState: true,
        },
      },
    },
  });
  if (!material) return { ok: false, status: 404, error: 'Material not found.' };

  if (moderator.role === 'LECTURER' && !['STUDENT', 'TUTOR'].includes(material.uploader?.role ?? '')) {
    return { ok: false, status: 404, error: 'Material not found.' };
  }

  let action: string;
  let data: Record<string, unknown>;
  const now = new Date();
  switch (input.action) {
    case 'APPROVE':
      if (material.status !== 'PENDING_REVIEW') return { ok: false, status: 409, error: 'Only pending materials can be approved.' };
      if (!material.files.some((file) => file.fileState === 'CLEAN' && file.uploadState === 'COMPLETED')
        && !getAllowlistedEmbedUrl(material.externalUrl ?? '')) {
        return { ok: false, status: 409, error: 'A clean file or supported external link is required before approval.' };
      }
      action = 'material.approved';
      data = { status: 'PUBLISHED', rejectionReason: null, reviewedById: moderator.clerkId, reviewedAt: now, publishedAt: now };
      break;
    case 'REJECT':
      if (material.status !== 'PENDING_REVIEW') return { ok: false, status: 409, error: 'Only pending materials can be rejected.' };
      if (!input.reason) return { ok: false, status: 400, error: 'A rejection reason is required.' };
      action = 'material.rejected';
      data = { status: 'REJECTED', rejectionReason: input.reason, reviewedById: moderator.clerkId, reviewedAt: now };
      break;
    case 'UNPUBLISH':
      if (material.status !== 'PUBLISHED') return { ok: false, status: 409, error: 'Only published materials can be unpublished.' };
      action = 'material.unpublished';
      data = { status: 'UNPUBLISHED', reviewedById: moderator.clerkId, reviewedAt: now };
      break;
    case 'DELETE':
      await deleteMaterialObjects(material.files);
      action = 'material.deleted';
      data = { status: 'ARCHIVED', deletedAt: now, reviewedById: moderator.clerkId, reviewedAt: now };
      break;
    case 'CHANGE_VISIBILITY':
      if (!input.visibility) return { ok: false, status: 400, error: 'A visibility is required.' };
      if (input.visibility === 'PUBLIC' && (moderator.role !== 'SUPER_ADMIN' || material.institutionId !== null)) {
        return { ok: false, status: 403, error: 'Only global platform materials can be made public.' };
      }
      if (material.institutionId === null && input.visibility !== 'PUBLIC') {
        return { ok: false, status: 409, error: 'Global materials must remain public.' };
      }
      if (['COURSE', 'SELECTED_STUDENTS'].includes(input.visibility) && !material.courseId) {
        return { ok: false, status: 409, error: 'Course visibility requires an assigned course.' };
      }
      if (input.visibility === 'SELECTED_STUDENTS' && material.selectedStudents.length === 0) {
        return { ok: false, status: 409, error: 'Selected-student visibility requires assigned students.' };
      }
      action = 'material.visibility.changed';
      data = { visibility: input.visibility };
      break;
  }

  try {
    await prisma.$transaction(async (transaction) => {
      const changed = await transaction.material.updateMany({
        where: { ...where, status: material.status },
        data,
      });
      if (changed.count !== 1) throw new Error('Material changed during moderation.');
      await writeSecurityAuditEvent(transaction, {
        actorId: moderator.clerkId,
        tenantId: material.institutionId,
        action: action as Parameters<typeof writeSecurityAuditEvent>[1]['action'],
        entityType: 'material',
        entityId: material.id,
      });
    });
    return { ok: true };
  } catch {
    return { ok: false, status: 409, error: 'Material could not be updated; refresh the queue and try again.' };
  }
}

async function deleteMaterialObjects(files: Array<{
  objectKey: string;
  multipartUploadId: string | null;
  uploadState: string;
}>): Promise<void> {
  const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
  for (const file of files) {
    if (file.uploadState === 'INITIATED' && file.multipartUploadId) {
      await abortPrivateMultipartUpload(file.objectKey, file.multipartUploadId);
    } else if (file.uploadState === 'COMPLETED') {
      await deletePrivateObject(file.objectKey);
    }
    if (accountId && file.uploadState !== 'ABORTED') {
      await releaseMaterialStorage(accountId, file.objectKey);
    }
  }
}