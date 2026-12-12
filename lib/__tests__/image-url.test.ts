import { describe, it, expect } from 'vitest';
import { isNextOptimizableImageUrl } from '@/lib/image-url';

describe('isNextOptimizableImageUrl', () => {
  it('allows local assets', () => {
    expect(isNextOptimizableImageUrl('/logo.png')).toBe(true);
  });

  it('allows configured remote hosts over https', () => {
    expect(isNextOptimizableImageUrl('https://img.clerk.com/avatar.png')).toBe(true);
    expect(isNextOptimizableImageUrl('https://res.cloudinary.com/demo/x.jpg')).toBe(true);
  });

  it('rejects unconfigured remote hosts (next/image would throw)', () => {
    expect(isNextOptimizableImageUrl('https://example.com/avatar.png')).toBe(false);
    expect(isNextOptimizableImageUrl('https://pub-123.r2.dev/avatar.png')).toBe(false);
  });

  it('rejects http URLs', () => {
    expect(isNextOptimizableImageUrl('http://img.clerk.com/avatar.png')).toBe(false);
  });

  it('rejects blob and data URLs (previews need plain <img>)', () => {
    expect(isNextOptimizableImageUrl('blob:https://app.example/abc')).toBe(false);
    expect(isNextOptimizableImageUrl('data:image/png;base64,iVBOR')).toBe(false);
  });

  it('rejects null/undefined/garbage', () => {
    expect(isNextOptimizableImageUrl(null)).toBe(false);
    expect(isNextOptimizableImageUrl(undefined)).toBe(false);
    expect(isNextOptimizableImageUrl('not a url')).toBe(false);
  });
});
