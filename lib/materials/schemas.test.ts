import { describe, expect, it } from 'vitest';
import { sanitizeMaterialFileName, uploadIntentSchema } from './schemas';

const validUpload = {
  title: 'Lecture notes',
  type: 'NOTES',
  visibility: 'COURSE',
  courseId: 'course-a',
  rightsToShare: true,
  fileName: 'week-1.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1024,
};

describe('material upload metadata', () => {
  it('accepts a supported file with a matching MIME type and rights assertion', () => {
    expect(uploadIntentSchema.safeParse(validUpload).success).toBe(true);
  });

  it('rejects mismatched extensions, unsupported SVG, missing rights, and unexpected tenant fields', () => {
    expect(uploadIntentSchema.safeParse({ ...validUpload, fileName: 'notes.pdf', mimeType: 'text/plain' }).success).toBe(false);
    expect(uploadIntentSchema.safeParse({ ...validUpload, fileName: 'diagram.svg', mimeType: 'image/svg+xml' }).success).toBe(false);
    expect(uploadIntentSchema.safeParse({ ...validUpload, rightsToShare: false }).success).toBe(false);
    expect(uploadIntentSchema.safeParse({ ...validUpload, institutionId: 'attacker-tenant' }).success).toBe(false);
  });

  it('sanitizes path separators and control characters from stored filenames', () => {
    const fileName = sanitizeMaterialFileName('../notes\u0000.pdf');
    expect(fileName).not.toContain('/');
    expect(fileName).not.toContain('\\');
    expect(fileName).not.toContain('\u0000');
  });
});