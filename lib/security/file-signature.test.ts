import { describe, expect, it } from 'vitest';
import { matchesFileMagicBytes } from './file-signature';
import { getTrustedClientIp } from './client-ip';

describe('matchesFileMagicBytes (M6 upload verification)', () => {
  it('accepts valid PDF, PNG, JPEG, GIF, WEBP, MP4, and WEBM headers', () => {
    expect(matchesFileMagicBytes(Buffer.from('%PDF-1.7\n'), 'application/pdf')).toBe(true);
    expect(matchesFileMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'image/png')).toBe(true);
    expect(matchesFileMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg')).toBe(true);
    expect(matchesFileMagicBytes(Buffer.from('GIF89a'), 'image/gif')).toBe(true);
    expect(matchesFileMagicBytes(Buffer.from('RIFF1234WEBP'), 'image/webp')).toBe(true);
    expect(matchesFileMagicBytes(Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]), 'video/mp4')).toBe(true);
    expect(matchesFileMagicBytes(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x00]), 'video/webm')).toBe(true);
  });

  it('rejects spoofed HTML/JS disguised as PDF or PNG', () => {
    const html = Buffer.from('<script>alert(1)</script>');
    expect(matchesFileMagicBytes(html, 'application/pdf')).toBe(false);
    expect(matchesFileMagicBytes(html, 'image/png')).toBe(false);
    expect(matchesFileMagicBytes(html, 'image/jpeg')).toBe(false);
  });
});

describe('getTrustedClientIp', () => {
  it('prefers x-vercel-forwarded-for over x-forwarded-for', () => {
    const headers = new Headers({
      'x-vercel-forwarded-for': '203.0.113.10',
      'x-forwarded-for': '198.51.100.1, 10.0.0.1',
    });
    expect(getTrustedClientIp(headers)).toBe('203.0.113.10');
  });

  it('falls back to x-forwarded-for (last/trusted hop) and x-real-ip', () => {
    // First XFF segment is client-supplied/spoofable; proxies append — last wins.
    expect(getTrustedClientIp(new Headers({ 'x-forwarded-for': '198.51.100.2, 10.0.0.1' }))).toBe('10.0.0.1');
    expect(getTrustedClientIp(new Headers({ 'x-real-ip': '192.0.2.5' }))).toBe('192.0.2.5');
    expect(getTrustedClientIp(new Headers())).toBe('unknown');
  });
});
