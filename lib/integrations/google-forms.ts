// lib/integrations/google-forms.ts
// Helpers for Google Forms integration: URL parsing, signed student tokens,
// and HMAC-SHA256 webhook signature verification.
import { createHmac, timingSafeEqual } from 'node:crypto';

export const GOOGLE_FORMS_MAX_REQUEST_AGE_MS = 5 * 60 * 1000; // 5 minutes
export const GOOGLE_FORMS_GRADER_VERSION = '2.0.0-mu-google-form';

export interface StudentFormTokenPayload {
  userId: string;
  assessmentId: string;
  email?: string;
  iat: number;
}

/**
 * Resolve the shared secret from environment variables.
 * Never hardcode a fallback secret.
 */
export function getGoogleFormsWebhookSecret(): string | null {
  const secret = process.env.GOOGLE_FORMS_WEBHOOK_SECRET;
  if (!secret || secret.trim().length === 0) return null;
  return secret.trim();
}

export function getGoogleFormsTokenSecret(): string | null {
  const secret =
    process.env.GOOGLE_FORMS_TOKEN_SECRET ?? process.env.GOOGLE_FORMS_WEBHOOK_SECRET;
  if (!secret || secret.trim().length === 0) return null;
  return secret.trim();
}

/**
 * Extract the Google Form ID from an edit link, viewform link, or raw ID.
 * Examples:
 * - https://docs.google.com/forms/d/1AbCdEfGhIjKlMnOp/edit -> 1AbCdEfGhIjKlMnOp
 * - https://docs.google.com/forms/d/e/1FAIpQLSe.../viewform -> 1FAIpQLSe...
 * - 1AbCdEfGhIjKlMnOp -> 1AbCdEfGhIjKlMnOp
 */
export function extractGoogleFormId(input: string | null | undefined): string | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  const editMatch = trimmed.match(/\/forms\/d\/([a-zA-Z0-9_-]{10,})(?:\/|$|\?)/);
  if (editMatch && editMatch[1] !== 'e') {
    return editMatch[1];
  }

  const publishedMatch = trimmed.match(/\/forms\/d\/e\/([a-zA-Z0-9_-]{10,})(?:\/|$|\?)/);
  if (publishedMatch) {
    return publishedMatch[1];
  }

  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * Extract the editable Google Form ID suitable for Apps Script `FormApp.openById()`.
 * Rejects published `/forms/d/e/1FAIpQL...` responder IDs because Apps Script cannot open them.
 */
export function extractGoogleFormEditId(input: string | null | undefined): string | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/\/forms\/d\/e\//.test(trimmed)) {
    return null;
  }

  const editMatch = trimmed.match(/\/forms\/d\/([a-zA-Z0-9_-]{10,})(?:\/|$|\?)/);
  if (editMatch && editMatch[1] !== 'e') {
    return editMatch[1];
  }

  if (/^1FAIpQL/i.test(trimmed)) {
    return null;
  }

  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export interface GoogleFormLinksValidation {
  valid: boolean;
  errors: {
    formUrl?: string;
    googleFormEditUrl?: string;
    googleFormPrefillUrl?: string;
  };
  editFormId: string | null;
  prefillEntryId: string | null;
}

export function validateGoogleFormLinks(input: {
  formUrl?: string | null;
  googleFormEditUrl?: string | null;
  googleFormPrefillUrl?: string | null;
}): GoogleFormLinksValidation {
  const errors: GoogleFormLinksValidation['errors'] = {};
  const formUrl = input.formUrl?.trim() ?? '';
  const editUrl = input.googleFormEditUrl?.trim() ?? '';
  const prefillUrl = input.googleFormPrefillUrl?.trim() ?? '';

  if (formUrl) {
    try {
      const parsed = new URL(formUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        errors.formUrl = 'Student link must start with https://.';
      } else if (
        parsed.hostname !== 'docs.google.com' ||
        !/\/forms\/d\/(e\/)?[a-zA-Z0-9_-]{10,}\/viewform/.test(parsed.pathname)
      ) {
        errors.formUrl =
          'Use the published Google Form responder link ending in /viewform (e.g. https://docs.google.com/forms/d/e/.../viewform).';
      }
    } catch {
      errors.formUrl = 'Enter a valid Student Link URL.';
    }
  }

  let editFormId: string | null = null;
  if (editUrl) {
    if (/\/forms\/d\/e\//.test(editUrl) || /^1FAIpQL/i.test(editUrl)) {
      errors.googleFormEditUrl =
        'This looks like a published responder link (/d/e/...). Paste the edit link (/forms/d/<ID>/edit) so Apps Script can open the form.';
    } else {
      editFormId = extractGoogleFormEditId(editUrl);
      if (!editFormId) {
        errors.googleFormEditUrl =
          'Paste the Google Form edit URL (https://docs.google.com/forms/d/<FORM_ID>/edit) or its raw edit Form ID.';
      }
    }
  }

  let prefillEntryId: string | null = null;
  if (prefillUrl) {
    prefillEntryId = extractPrefillEntryId(prefillUrl);
    if (!prefillEntryId) {
      errors.googleFormPrefillUrl =
        'Prefilled link must contain an entry.<digits> parameter (or paste the entry.<digits> ID directly).';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    editFormId,
    prefillEntryId,
  };
}

export function validateGoogleFormScore(
  score: unknown,
  total: unknown,
): { valid: true; score: number; total: number } | { valid: false; error: string } {
  const numericScore = typeof score === 'number' ? score : Number(score);
  const numericTotal = typeof total === 'number' ? total : Number(total);

  if (!Number.isFinite(numericTotal) || numericTotal <= 0) {
    return { valid: false, error: 'Total marks must be greater than 0.' };
  }
  if (!Number.isFinite(numericScore)) {
    return { valid: false, error: 'Score must be a valid number.' };
  }
  if (numericScore < 0) {
    return { valid: false, error: 'Score cannot be below 0.' };
  }
  if (numericScore > numericTotal) {
    return {
      valid: false,
      error: `Score (${numericScore}) cannot exceed total marks (${numericTotal}).`,
    };
  }
  return { valid: true, score: numericScore, total: numericTotal };
}

/**
 * Extract the `entry.<digits>` parameter name from a Google Forms prefilled link.
 * Example:
 * - https://docs.google.com/forms/d/e/.../viewform?usp=pp_url&entry.123456789=TOKEN -> entry.123456789
 */
export function extractPrefillEntryId(input: string | null | undefined): string | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^entry\.\d+$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    for (const key of parsed.searchParams.keys()) {
      if (/^entry\.\d+$/.test(key)) {
        return key;
      }
    }
  } catch {
    // Fallback regex for partial URLs
    const match = trimmed.match(/[?&](entry\.\d+)=/);
    if (match) return match[1];
  }

  return null;
}

/**
 * Build a prefilled Google Form URL containing the student's signed token.
 */
export function buildPrefilledFormUrl(
  formUrl: string,
  prefillEntryId: string,
  token: string,
): string {
  const parsed = new URL(formUrl);
  parsed.searchParams.set('usp', 'pp_url');
  parsed.searchParams.set(prefillEntryId, token);
  return parsed.toString();
}

/**
 * Sign a compact HMAC-SHA256 student token: `<base64url(json)>.<base64url(hmac)>`.
 */
export function signStudentFormToken(
  payload: Omit<StudentFormTokenPayload, 'iat'> & { iat?: number },
  secret: string,
): string {
  const fullPayload: StudentFormTokenPayload = {
    userId: payload.userId,
    assessmentId: payload.assessmentId,
    ...(payload.email ? { email: payload.email.trim().toLowerCase() } : {}),
    iat: payload.iat ?? Date.now(),
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

/**
 * Verify a student form token using constant-time HMAC-SHA256 comparison.
 * Returns null if malformed, tampered, or missing required fields.
 */
export function verifyStudentFormToken(
  token: string | null | undefined,
  secret: string,
): StudentFormTokenPayload | null {
  if (!token || typeof token !== 'string' || !secret) return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = createHmac('sha256', secret).update(encoded).digest('base64url');
  const actualBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(actualBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    if (
      typeof parsed.userId !== 'string' ||
      !parsed.userId ||
      typeof parsed.assessmentId !== 'string' ||
      !parsed.assessmentId ||
      typeof parsed.iat !== 'number'
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      assessmentId: parsed.assessmentId,
      email: typeof parsed.email === 'string' ? parsed.email.trim().toLowerCase() : undefined,
      iat: parsed.iat,
    };
  } catch {
    return null;
  }
}

/**
 * Verify `x-signature` header (HMAC-SHA256 hex digest of raw request body).
 * Accepts either raw lowercase/uppercase hex or `sha256=<hex>`.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  secret: string,
): boolean {
  if (!signatureHeader || typeof signatureHeader !== 'string' || !secret) return false;
  const cleaned = signatureHeader.trim().replace(/^sha256=/i, '');
  if (!/^[a-f0-9]{64}$/i.test(cleaned)) return false;

  const expectedHex = createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  const actualBuf = Buffer.from(cleaned.toLowerCase(), 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Reject webhook requests whose `sentAt` timestamp is missing, invalid,
 * older than `maxAgeMs` (default 5 minutes), or more than 5 minutes in the future.
 */
export function isRequestTimestampFresh(
  sentAt: unknown,
  nowMs: number = Date.now(),
  maxAgeMs: number = GOOGLE_FORMS_MAX_REQUEST_AGE_MS,
): boolean {
  if (typeof sentAt !== 'string' && typeof sentAt !== 'number') return false;
  const ts = typeof sentAt === 'number' ? sentAt : Date.parse(sentAt);
  if (!Number.isFinite(ts)) return false;
  return Math.abs(nowMs - ts) <= maxAgeMs;
}
