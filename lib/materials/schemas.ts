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
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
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

const uploadIntentBaseSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  type: z.enum(MATERIAL_TYPES),
  visibility: z.enum(MATERIAL_VISIBILITIES),
  courseId: z.string().trim().min(1).max(64).optional().nullable(),
  programmeId: z.string().trim().min(1).max(64).optional().nullable(),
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

export function sanitizeMaterialFileName(fileName: string): string {
  const basename = fileName.replace(/[\\/]/g, '_');
  const sanitized = basename
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^\p{L}\p{N}._ -]/gu, '_')
    .replace(/^[. ]+|[. ]+$/g, '')
    .slice(0, 180);

  return sanitized || 'learning-material';
}