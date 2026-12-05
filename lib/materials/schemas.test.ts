import { describe, expect, it } from 'vitest';
import { sanitizeMaterialFileName, uploadIntentSchema, validateMaterialFileMagic } from './schemas';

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

  it('checks supported file signatures against the declared type', () => {
    expect(validateMaterialFileMagic('notes.pdf', 'application/pdf', new TextEncoder().encode('%PDF-1.7'))).toBe(true);
    expect(validateMaterialFileMagic('notes.pdf', 'application/pdf', new TextEncoder().encode('not a pdf'))).toBe(false);
    expect(validateMaterialFileMagic('slides.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBe(true);
    expect(validateMaterialFileMagic('movie.mp4', 'video/mp4', new Uint8Array([0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70]))).toBe(true);
  });
});