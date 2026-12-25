import { z } from 'zod';

export const MATERIAL_TYPES = [
  'PAST_PAPER',
  'NOTES',
  'LECTURE_SLIDES',
  'VIDEO',
  'AUDIO',
  'IMAGE',
  'DOCUMENT',
  'EXTERNAL_LINK',
  'OTHER',
] as const;

export const MATERIAL_VISIBILITIES = [
  'PUBLIC',
  'INSTITUTION',
  'COURSE',
  'SELECTED_STUDENTS',
  'PRIVATE',
] as const;

const ALLOWED_FILE_TYPES: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.xls': ['application/vnd.ms-excel'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  '.ppt': ['application/vnd.ms-powerpoint'],
  '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  '.odt': ['application/vnd.oasis.opendocument.text'],
  '.ods': ['application/vnd.oasis.opendocument.spreadsheet'],
  '.odp': ['application/vnd.oasis.opendocument.presentation'],
  '.jpg': ['image/jpeg', 'image/jpg'],
  '.jpeg': ['image/jpeg', 'image/jpg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
  '.gif': ['image/gif'],
  '.mp4': ['video/mp4'],
  '.webm': ['video/webm'],
  '.mp3': ['audio/mpeg'],
  '.m4a': ['audio/mp4', 'audio/x-m4a'],
  '.wav': ['audio/wav', 'audio/x-wav'],
  '.txt': ['text/plain'],
  '.md': ['text/markdown', 'text/plain'],
  '.csv': ['text/csv', 'application/csv'],
};

export const MAX_MATERIAL_FILE_BYTES = 500 * 1024 * 1024;
export const MATERIAL_UPLOAD_PART_SIZE = 8 * 1024 * 1024;
export const MATERIAL_FILE_ACCEPT = Object.keys(ALLOWED_FILE_TYPES).join(',');

export const materialListQuerySchema = z.object({
  q: z.string().trim().max(120).default(''),
  type: z.enum(MATERIAL_TYPES).optional(),
  courseId: z.string().trim().min(1).max(64).optional(),
  programmeId: z.string().trim().min(1).max(64).optional(),
  year: z.coerce.number().int().min(1900).max(2100).optional(),
  tag: z.string().trim().min(1).max(48).optional(),
  sort: z.enum(['recent', 'downloads']).default('recent'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
}).strict();

export const materialProgressSchema = z.object({
  pageNumber: z.number().int().min(1).max(100_000).nullable().optional(),
  positionSeconds: z.number().int().min(0).max(86_400).nullable().optional(),
}).strict().refine((value) => value.pageNumber !== undefined || value.positionSeconds !== undefined);

export const materialReportSchema = z.object({
  reason: z.enum(['COPYRIGHT', 'MALWARE', 'INCORRECT', 'INAPPROPRIATE', 'DUPLICATE', 'OTHER']),
  details: z.string().trim().max(1000).optional().nullable(),
}).strict();

export const materialModerationQuerySchema = z.object({
  status: z.enum(['PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'UNPUBLISHED', 'ARCHIVED']).default('PENDING_REVIEW'),
  scope: z.enum(['global', 'institution']).optional(),
  institutionId: z.string().trim().min(1).max(64).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
}).strict();

export const materialReportQuerySchema = z.object({
  status: z.enum(['OPEN', 'REVIEWED', 'DISMISSED', 'ACTIONED']).default('OPEN'),
  scope: z.enum(['global', 'institution']).optional(),
  institutionId: z.string().trim().min(1).max(64).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(25),
}).strict();

export const materialCategoryQuerySchema = z.object({
  scope: z.enum(['global', 'institution']).optional(),
  institutionId: z.string().trim().min(1).max(64).optional(),
}).strict();

export const materialModerationActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'UNPUBLISH', 'DELETE', 'CHANGE_VISIBILITY']),
  reason: z.string().trim().min(1).max(500).optional(),
  visibility: z.enum(MATERIAL_VISIBILITIES).optional(),
}).strict().superRefine((value, context) => {
  if (value.action === 'REJECT' && !value.reason) {
    context.addIssue({ code: 'custom', path: ['reason'], message: 'A rejection reason is required.' });
  }
  if (value.action === 'CHANGE_VISIBILITY' && !value.visibility) {
    context.addIssue({ code: 'custom', path: ['visibility'], message: 'A visibility is required.' });
  }
  if (value.action !== 'CHANGE_VISIBILITY' && value.visibility) {
    context.addIssue({ code: 'custom', path: ['visibility'], message: 'Visibility is only valid for a visibility change.' });
  }
});

export const materialBulkModerationSchema = z.object({
  ids: z.array(z.string().trim().min(1).max(64)).min(1).max(50),
  action: z.enum(['APPROVE', 'REJECT', 'UNPUBLISH', 'DELETE']),
  reason: z.string().trim().min(1).max(500).optional(),
}).strict().superRefine((value, context) => {
  if (new Set(value.ids).size !== value.ids.length) {
    context.addIssue({ code: 'custom', path: ['ids'], message: 'Duplicate material IDs are not allowed.' });
  }
  if (value.action === 'REJECT' && !value.reason) {
    context.addIssue({ code: 'custom', path: ['reason'], message: 'A rejection reason is required.' });
  }
});

export const materialReportReviewSchema = z.object({
  status: z.enum(['REVIEWED', 'DISMISSED', 'ACTIONED']),
}).strict();

export const materialCategorySchema = z.object({
  name: z.string().trim().min(2).max(48),
}).strict();

export function getAllowlistedEmbedUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const host = url.hostname.toLowerCase();

    if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host)) {
      const videoId = host === 'youtu.be'
        ? url.pathname.split('/').filter(Boolean)[0]
        : url.pathname === '/watch'
          ? url.searchParams.get('v')
          : url.pathname.split('/').filter(Boolean).at(-1);
      if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;
      return `https://www.youtube-nocookie.com/embed/${videoId}`;
    }

    if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
      const videoId = url.pathname.split('/').filter(Boolean).find((segment) => /^\d{1,20}$/.test(segment));
      if (!videoId) return null;
      return `https://player.vimeo.com/video/${videoId}`;
    }

    return null;
  } catch {
    return null;
  }
}

export const externalMaterialCreateSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  type: z.enum(['VIDEO', 'EXTERNAL_LINK']),
  visibility: z.enum(MATERIAL_VISIBILITIES),
  courseId: z.string().trim().min(1).max(64).optional().nullable(),
  programmeId: z.string().trim().min(1).max(64).optional().nullable(),
  selectedStudentIds: z.array(z.string().trim().min(1).max(64)).max(100).default([]),
  year: z.number().int().min(1900).max(2100).optional().nullable(),
  week: z.number().int().min(1).max(60).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(48)).max(10).default([]),
  rightsToShare: z.literal(true),
  externalUrl: z.string().trim().url().max(2048),
}).strict().superRefine((value, context) => {
  if (!getAllowlistedEmbedUrl(value.externalUrl)) {
    context.addIssue({ code: 'custom', path: ['externalUrl'], message: 'Only secure YouTube and Vimeo links are supported.' });
  }
  if (value.visibility === 'SELECTED_STUDENTS' && value.selectedStudentIds.length === 0) {
    context.addIssue({ code: 'custom', path: ['selectedStudentIds'], message: 'Select at least one student.' });
  }
  if (value.visibility !== 'SELECTED_STUDENTS' && value.selectedStudentIds.length > 0) {
    context.addIssue({ code: 'custom', path: ['selectedStudentIds'], message: 'Student assignments require selected-student visibility.' });
  }
});

export function getMaterialFileValidationError(
  fileName: string,
  mimeType: string,
  sizeBytes: number,
  maxFileBytes = MAX_MATERIAL_FILE_BYTES,
): string | null {
  const extension = fileName.toLowerCase().match(/\.[^.\\/]+$/)?.[0];
  const supportedMimeTypes = extension ? ALLOWED_FILE_TYPES[extension] : undefined;
  if (!supportedMimeTypes || !supportedMimeTypes.includes(mimeType)) return 'Unsupported file type or mismatched extension.';
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) return 'Empty files are not allowed.';
  if (sizeBytes > Math.min(maxFileBytes, MAX_MATERIAL_FILE_BYTES)) return 'File exceeds the upload limit for your role.';
  return null;
}

export function validateMaterialFileMagic(fileName: string, mimeType: string, prefix: Uint8Array): boolean {
  const extension = fileName.toLowerCase().match(/\.[^.\\/]+$/)?.[0];
  const bytes = Array.from(prefix);
  const startsWith = (...signature: number[]) => signature.every((byte, index) => bytes[index] === byte);
  const ascii = (value: string, offset = 0) => value.split('').every((character, index) => bytes[offset + index] === character.charCodeAt(0));

  if (!extension || !ALLOWED_FILE_TYPES[extension]?.includes(mimeType)) return false;
  if (extension === '.pdf') return ascii('%PDF-');
  if (extension === '.jpg' || extension === '.jpeg') return startsWith(0xff, 0xd8, 0xff);
  if (extension === '.png') return startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (extension === '.webp') return ascii('RIFF') && ascii('WEBP', 8);
  if (extension === '.gif') return ascii('GIF87a') || ascii('GIF89a');
  if (['.doc', '.xls', '.ppt'].includes(extension)) return startsWith(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
  if (['.docx', '.xlsx', '.pptx', '.odt', '.ods', '.odp'].includes(extension)) return startsWith(0x50, 0x4b, 0x03, 0x04);
  if (extension === '.mp4' || extension === '.m4a') return ascii('ftyp', 4);
  if (extension === '.webm') return startsWith(0x1a, 0x45, 0xdf, 0xa3);
  if (extension === '.mp3') return ascii('ID3') || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  if (extension === '.wav') return ascii('RIFF') && ascii('WAVE', 8);
  if (['.txt', '.md', '.csv'].includes(extension)) {
    if (bytes.includes(0)) return false;
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(prefix, { stream: true });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

const uploadIntentBaseSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  type: z.enum(MATERIAL_TYPES),
  visibility: z.enum(MATERIAL_VISIBILITIES),
  courseId: z.string().trim().min(1).max(64).optional().nullable(),
  programmeId: z.string().trim().min(1).max(64).optional().nullable(),
  replaceMaterialId: z.string().trim().min(1).max(64).optional().nullable(),
  selectedStudentIds: z.array(z.string().trim().min(1).max(64)).max(100).default([]),
  year: z.number().int().min(1900).max(2100).optional().nullable(),
  week: z.number().int().min(1).max(60).optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(48)).max(10).default([]),
  rightsToShare: z.literal(true),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(127),
  sizeBytes: z.number().int().positive().max(MAX_MATERIAL_FILE_BYTES),
}).strict();

export const uploadIntentSchema = uploadIntentBaseSchema.superRefine((value, context) => {
  const extension = value.fileName.toLowerCase().match(/\.[^.\\/]+$/)?.[0];
  const supportedMimeTypes = extension ? ALLOWED_FILE_TYPES[extension] : undefined;

  if (!supportedMimeTypes || !supportedMimeTypes.includes(value.mimeType)) {
    context.addIssue({ code: 'custom', path: ['fileName'], message: 'File type and extension are not supported.' });
  }
  if (value.visibility === 'SELECTED_STUDENTS' && value.selectedStudentIds.length === 0) {
    context.addIssue({ code: 'custom', path: ['selectedStudentIds'], message: 'Select at least one student.' });
  }
  if (value.visibility !== 'SELECTED_STUDENTS' && value.selectedStudentIds.length > 0) {
    context.addIssue({ code: 'custom', path: ['selectedStudentIds'], message: 'Student assignments require selected-student visibility.' });
  }
});

export const uploadPartSchema = z.object({
  partNumber: z.number().int().min(1).max(10000),
}).strict();

export const completeUploadSchema = z.object({
  parts: z.array(z.object({
    partNumber: z.number().int().min(1).max(10000),
    etag: z.string().trim().min(1).max(128).regex(/^"?[a-fA-F0-9-]+"?$/),
  }).strict()).min(1).max(10000),
}).strict().superRefine(({ parts }, context) => {
  const numbers = parts.map(({ partNumber }) => partNumber);
  if (new Set(numbers).size !== numbers.length) {
    context.addIssue({ code: 'custom', path: ['parts'], message: 'Part numbers must be unique.' });
  }
});

export const materialScanResultSchema = z.object({
  objectKey: z.string().min(1).max(512),
  resultId: z.string().min(1).max(128),
  verdict: z.enum(['CLEAN', 'INFECTED', 'ERROR']),
}).strict();

export const pendingMaterialEditSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  year: z.number().int().min(1900).max(2100).nullable().optional(),
  week: z.number().int().min(1).max(60).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(48)).max(10).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'At least one field is required.');

export function sanitizeMaterialFileName(fileName: string): string {
  const basename = fileName.replace(/[\\/]/g, '_');
  const sanitized = basename
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^\p{L}\p{N}._ -]/gu, '_')
    .replace(/^[. ]+|[. ]+$/g, '')
    .slice(0, 180);

  return sanitized || 'learning-material';
}