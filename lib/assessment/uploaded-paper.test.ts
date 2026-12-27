import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ALLOWED_PAPER_TYPES,
  sanitizePaperFileName,
  validatePaperScore,
  validatePaperUpload,
} from './uploaded-paper';

const PDF_MAGIC = Buffer.from('%PDF-1.7\n%test', 'ascii');
const DOCX_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
const EXE_MAGIC = Buffer.from('MZ\x90\x00\x03\x00\x00\x00', 'binary');

describe('uploaded-paper validation helpers', () => {
  it('sanitizes dangerous path characters from file names', () => {
    expect(sanitizePaperFileName('../../etc/passwd.pdf')).toBe('passwd.pdf');
    expect(sanitizePaperFileName('my<script>answer?.pdf')).toBe('my_script_answer_.pdf');
  });

  it('accepts valid PDF and DOCX uploads matching magic bytes and size limit', () => {
    expect(
      validatePaperUpload(
        { fileName: 'exam.pdf', mimeType: 'application/pdf', sizeBytes: PDF_MAGIC.length, buffer: PDF_MAGIC },
        DEFAULT_ALLOWED_PAPER_TYPES,
        10,
      ),
    ).toEqual({ valid: true });

    expect(
      validatePaperUpload(
        {
          fileName: 'answers.docx',
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          sizeBytes: DOCX_MAGIC.length,
          buffer: DOCX_MAGIC,
        },
        DEFAULT_ALLOWED_PAPER_TYPES,
        10,
      ),
    ).toEqual({ valid: true });
  });

  it('rejects spoofed magic bytes, disallowed types, mismatched extensions, and oversized files', () => {
    // Spoofed executable disguised as PDF
    const spoofed = validatePaperUpload(
      { fileName: 'malware.pdf', mimeType: 'application/pdf', sizeBytes: EXE_MAGIC.length, buffer: EXE_MAGIC },
      DEFAULT_ALLOWED_PAPER_TYPES,
      10,
    );
    expect(spoofed.valid).toBe(false);
    expect(spoofed.error).toMatch(/do not match/i);

    // Disallowed MIME type
    const badMime = validatePaperUpload(
      { fileName: 'script.sh', mimeType: 'application/x-sh', sizeBytes: 10, buffer: Buffer.from('#!/bin/sh') },
      DEFAULT_ALLOWED_PAPER_TYPES,
      10,
    );
    expect(badMime.valid).toBe(false);

    // Oversized file
    const tooBig = validatePaperUpload(
      { fileName: 'huge.pdf', mimeType: 'application/pdf', sizeBytes: 2 * 1024 * 1024 + 1, buffer: PDF_MAGIC },
      DEFAULT_ALLOWED_PAPER_TYPES,
      2,
    );
    expect(tooBig.valid).toBe(false);
    expect(tooBig.error).toMatch(/maximum allowed size/i);

    // Mismatched extension
    const badExt = validatePaperUpload(
      { fileName: 'notes.txt', mimeType: 'application/pdf', sizeBytes: PDF_MAGIC.length, buffer: PDF_MAGIC },
      DEFAULT_ALLOWED_PAPER_TYPES,
      10,
    );
    expect(badExt.valid).toBe(false);
    expect(badExt.error).toMatch(/extension/i);
  });

  it('validates manual paper scores strictly within [0, total]', () => {
    expect(validatePaperScore(0, 50)).toEqual({ valid: true, score: 0 });
    expect(validatePaperScore(50, 50)).toEqual({ valid: true, score: 50 });
    expect(validatePaperScore(37.5, 50)).toEqual({ valid: true, score: 37.5 });

    expect(validatePaperScore(-1, 50).valid).toBe(false);
    expect(validatePaperScore(50.5, 50).valid).toBe(false);
    expect(validatePaperScore('not-a-number', 50).valid).toBe(false);
  });
});
