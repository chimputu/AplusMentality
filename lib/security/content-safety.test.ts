import { describe, expect, it } from 'vitest';
import { evaluateMediaContentSafety } from '@/lib/security/content-safety';

describe('evaluateMediaContentSafety', () => {
  it('always blocks pornographic videos even with academic words present', () => {
    const res = evaluateMediaContentSafety({
      fileName: 'anatomy_porn_clip.mp4',
      mimeType: 'video/mp4',
      educationalContextConfirmed: true,
    });
    expect(res.decision).toBe('BLOCK');
    expect(res.matchedCategory).toBe('pornographic');
  });

  it('always blocks pornographic images', () => {
    const res = evaluateMediaContentSafety({
      fileName: 'explicit_nsfw_image.jpg',
      mimeType: 'image/jpeg',
    });
    expect(res.decision).toBe('BLOCK');
    expect(res.matchedCategory).toBe('pornographic');
  });

  it('blocks sensitive sexual images without educational context', () => {
    const res = evaluateMediaContentSafety({
      fileName: 'nude_photo_upload.png',
      mimeType: 'image/png',
    });
    expect(res.decision).toBe('BLOCK');
    expect(res.matchedCategory).toBe('sensitive_sexual');
  });

  it('flags reproductive anatomy diagrams with educational context for review instead of blocking', () => {
    const res = evaluateMediaContentSafety({
      fileName: 'reproductive_system_diagram.png',
      mimeType: 'image/png',
      title: 'BIO111 Reproductive Anatomy Lecture Diagram',
    });
    expect(res.decision).toBe('REVIEW_REQUIRED');
    expect(res.isEducationalContext).toBe(true);
  });

  it('allows normal educational images and videos', () => {
    expect(
      evaluateMediaContentSafety({
        fileName: 'physics_projectile_assessment_diagram.png',
        mimeType: 'image/png',
      }).decision,
    ).toBe('ALLOW');

    expect(
      evaluateMediaContentSafety({
        fileName: 'lecture_01_intro_programming.mp4',
        mimeType: 'video/mp4',
      }).decision,
    ).toBe('ALLOW');
  });

  it('allows non-media documents like PDFs without flagging', () => {
    const res = evaluateMediaContentSafety({
      fileName: 'sexual_health_nursing_notes.pdf',
      mimeType: 'application/pdf',
    });
    expect(res.decision).toBe('ALLOW');
  });
});
