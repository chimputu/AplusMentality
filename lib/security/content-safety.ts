// lib/security/content-safety.ts
// Content safety policy for uploaded images and videos on A+ Mentality.
//
// Policy:
//   - Pornographic videos and images are strictly blocked.
//   - Explicit/sensitive sexual media WITHOUT legitimate academic/educational
//     context is blocked.
//   - Sensitive imagery/media WITH clear educational context (e.g. Anatomy,
//     Biology, Nursing, Health Sciences diagrams) is NOT hard-blocked — it is
//     returned as REVIEW_REQUIRED so a lecturer or admin can review it first.
//
// Note: This layer performs deterministic metadata/filename/context checks at
// zero cost. For pixel-level detection of disguised media, pair it with an
// external vision moderation provider (e.g. Cloudinary AWS Rekognition add-on,
// Sightengine, or Google Cloud Vision SafeSearch).

export type MediaSafetyDecision = 'ALLOW' | 'REVIEW_REQUIRED' | 'BLOCK';

export interface MediaSafetyInput {
  fileName: string;
  mimeType: string;
  title?: string | null;
  description?: string | null;
  folder?: string | null;
  educationalContextConfirmed?: boolean;
}

export interface MediaSafetyResult {
  decision: MediaSafetyDecision;
  isEducationalContext: boolean;
  matchedCategory?: 'pornographic' | 'sensitive_sexual';
  reason?: string;
}

// Always blocked (never valid educational material)
const PORNOGRAPHIC_PATTERNS: RegExp[] = [
  /\bporn(?:ography|ographic|hub)?\b/i,
  /\bxxx\b/i,
  /\bhentai\b/i,
  /\bonlyfans\b/i,
  /\bsex[\s._-]*tape\b/i,
  /\bbrazzers\b/i,
  /\bnsfw\b/i,
  /\bexplicit[\s._-]*sex\b/i,
];

// Sensitive terms that are blocked unless legitimate educational context exists
const SENSITIVE_SEXUAL_PATTERNS: RegExp[] = [
  /\bnude(?:s|ity)?\b/i,
  /\bnaked\b/i,
  /\berotic(?:a)?\b/i,
  /\bgenital(?:s|ia)?\b/i,
  /\bintercourse\b/i,
  /\breproductive[\s._-]*(?:system|anatomy|organ|health)\b/i,
  /\bsexual[\s._-]*(?:anatomy|health|reproduction|education|transmitted)\b/i,
];

// Strong academic/health-sciences signals indicating legitimate learning content
const EDUCATIONAL_CONTEXT_PATTERNS: RegExp[] = [
  /\banatomy\b/i,
  /\bphysiology\b/i,
  /\bbiology\b/i,
  /\bbio\s*\d{3,4}\b/i,
  /\bnursing\b/i,
  /\bmedicine\b/i,
  /\bmedical\b/i,
  /\bclinical\b/i,
  /\bobstetrics?\b/i,
  /\bgyna?ecology\b/i,
  /\bhistology\b/i,
  /\bembryology\b/i,
  /\bpathology\b/i,
  /\bpublic[\s._-]*health\b/i,
  /\bdiagram\b/i,
  /\btextbook\b/i,
  /\blecture\b/i,
];

export function evaluateMediaContentSafety(input: MediaSafetyInput): MediaSafetyResult {
  const mime = (input.mimeType || '').toLowerCase();
  const isVideo = mime.startsWith('video/');
  const isImage = mime.startsWith('image/');

  // Non-media documents (PDF, DOCX, PPTX, XLSX) pass through standard virus/magic-byte checks.
  if (!isImage && !isVideo) {
    return { decision: 'ALLOW', isEducationalContext: false };
  }

  const combinedText = [input.fileName, input.title ?? '', input.description ?? '']
    .join(' ')
    .replace(/[_-]+/g, ' ');

  const isEducationalContext =
    Boolean(input.educationalContextConfirmed) ||
    EDUCATIONAL_CONTEXT_PATTERNS.some((pattern) => pattern.test(combinedText));

  // 1. Pornographic content is ALWAYS blocked (images and videos).
  if (PORNOGRAPHIC_PATTERNS.some((pattern) => pattern.test(combinedText))) {
    return {
      decision: 'BLOCK',
      isEducationalContext,
      matchedCategory: 'pornographic',
      reason: isVideo
        ? 'Pornographic videos are not allowed on A+ Mentality.'
        : 'Pornographic or sexually explicit images are not allowed on A+ Mentality.',
    };
  }

  // 2. Sensitive sexual/anatomical terms:
  //    - Allowed into human review ONLY when legitimate educational context exists.
  //    - Blocked otherwise.
  if (SENSITIVE_SEXUAL_PATTERNS.some((pattern) => pattern.test(combinedText))) {
    if (isEducationalContext) {
      return {
        decision: 'REVIEW_REQUIRED',
        isEducationalContext: true,
        matchedCategory: 'sensitive_sexual',
        reason:
          'This upload references sensitive anatomical or sexual health material and has been flagged for moderator review before publishing.',
      };
    }

    return {
      decision: 'BLOCK',
      isEducationalContext: false,
      matchedCategory: 'sensitive_sexual',
      reason: isVideo
        ? 'Explicit sexual videos are not allowed. Only approved educational material may be uploaded.'
        : 'Explicit sexual images are not allowed unless clearly linked to educational coursework (for example, Anatomy, Biology, or Nursing).',
    };
  }

  return { decision: 'ALLOW', isEducationalContext };
}
