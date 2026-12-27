// lib/assessment/uploaded-paper.ts
// Validation and policy helpers for UPLOADED_PAPER assessments.
import { matchesFileMagicBytes } from '@/lib/security/file-signature';

export const DEFAULT_ALLOWED_PAPER_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export const SUPPORTED_PAPER_TYPE_OPTIONS: { mime: string; label: string; extensions: string[] }[] = [
  { mime: 'application/pdf', label: 'PDF (.pdf)', extensions: ['.pdf'] },
  {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    label: 'Word (.docx)',
    extensions: ['.docx'],
  },
  { mime: 'application/msword', label: 'Legacy Word (.doc)', extensions: ['.doc'] },
  { mime: 'image/png', label: 'PNG Image (.png)', extensions: ['.png'] },
  { mime: 'image/jpeg', label: 'JPEG Image (.jpg, .jpeg)', extensions: ['.jpg', '.jpeg'] },
];

export const QUESTION_PAPER_ALLOWED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

const MIME_TO_EXTENSIONS = new Map<string, string[]>(
  SUPPORTED_PAPER_TYPE_OPTIONS.map((opt) => [opt.mime, opt.extensions]),
);

export function sanitizePaperFileName(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? 'submission';
  const cleaned = base.replace(/[^\w.\- ()]/g, '_').replace(/\s+/g, ' ').trim();
  return (cleaned || 'submission').slice(0, 140);
}

export function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

export interface PaperFileValidationInput {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  buffer: Buffer;
}

export interface PaperFileValidationResult {
  valid: boolean;
  error?: string;
}

export function validatePaperUpload(
  input: PaperFileValidationInput,
  allowedTypes: readonly string[],
  maxSizeMb: number,
): PaperFileValidationResult {
  const normalizedMime = input.mimeType.trim().toLowerCase();
  const maxBytes = Math.max(1, maxSizeMb) * 1024 * 1024;

  if (!allowedTypes.includes(normalizedMime)) {
    return {
      valid: false,
      error: `File type "${normalizedMime || 'unknown'}" is not allowed for this assessment.`,
    };
  }

  const ext = getExtension(input.fileName);
  const validExts = MIME_TO_EXTENSIONS.get(normalizedMime) ?? [];
  if (validExts.length > 0 && (!ext || !validExts.includes(ext))) {
    return {
      valid: false,
      error: `File extension "${ext || 'none'}" does not match declared type ${normalizedMime}.`,
    };
  }

  if (input.sizeBytes <= 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }

  if (input.sizeBytes > maxBytes) {
    return {
      valid: false,
      error: `File "${input.fileName}" exceeds the maximum allowed size of ${maxSizeMb} MB.`,
    };
  }

  if (!matchesFileMagicBytes(input.buffer, normalizedMime)) {
    return {
      valid: false,
      error: `File "${input.fileName}" contents do not match its declared type (${normalizedMime}).`,
    };
  }

  return { valid: true };
}

export function validatePaperScore(
  score: unknown,
  total: number,
): { valid: true; score: number } | { valid: false; error: string } {
  const numeric = typeof score === 'number' ? score : Number(score);
  if (!Number.isFinite(numeric)) {
    return { valid: false, error: 'Score must be a valid number.' };
  }
  if (numeric < 0) {
    return { valid: false, error: 'Score cannot be below 0.' };
  }
  if (numeric > total) {
    return { valid: false, error: `Score (${numeric}) cannot exceed total marks (${total}).` };
  }
  return { valid: true, score: numeric };
}

export const MAX_PAPER_FILES_PER_SUBMISSION = 5;
export const MAX_PAPER_SUBMISSIONS_PER_HOUR = 10;
export const SCANNER_SETUP_MESSAGE =
  'Malware scanner is not configured. Set MATERIAL_SCAN_PIPELINE_READY=true and MATERIAL_SCAN_PROVIDER (e.g. clamav or cloud-scanner) before publishing uploaded-paper assessments.';

export function validatePaperUploadMeta(
  input: { fileName: string; mimeType: string; sizeBytes: number },
  allowedTypes: readonly string[],
  maxSizeMb: number,
): PaperFileValidationResult {
  const normalizedMime = input.mimeType.trim().toLowerCase();
  const maxBytes = Math.max(1, maxSizeMb) * 1024 * 1024;

  if (!allowedTypes.includes(normalizedMime)) {
    return {
      valid: false,
      error: `File type "${normalizedMime || 'unknown'}" is not allowed for this assessment.`,
    };
  }

  const ext = getExtension(input.fileName);
  const validExts = MIME_TO_EXTENSIONS.get(normalizedMime) ?? [];
  if (validExts.length > 0 && (!ext || !validExts.includes(ext))) {
    return {
      valid: false,
      error: `File extension "${ext || 'none'}" does not match declared type ${normalizedMime}.`,
    };
  }

  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }

  if (input.sizeBytes > maxBytes) {
    return {
      valid: false,
      error: `File "${input.fileName}" exceeds the maximum allowed size of ${maxSizeMb} MB.`,
    };
  }

  return { valid: true };
}

export function isPaperScannerEnabled(): boolean {
  return (
    process.env.MATERIAL_SCAN_PIPELINE_READY === 'true' &&
    Boolean(process.env.MATERIAL_SCAN_PROVIDER?.trim())
  );
}
