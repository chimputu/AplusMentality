import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildPrefilledFormUrl,
  extractGoogleFormId,
  extractPrefillEntryId,
  isRequestTimestampFresh,
  signStudentFormToken,
  verifyStudentFormToken,
  verifyWebhookSignature,
} from './google-forms';

describe('google-forms helpers', () => {
  const secret = 'test-webhook-secret-key';

  describe('extractGoogleFormId', () => {
    it('extracts form id from edit url', () => {
      expect(
        extractGoogleFormId('https://docs.google.com/forms/d/1AbCdEfGhIjKlMnOpQrSt/edit?usp=sharing'),
      ).toBe('1AbCdEfGhIjKlMnOpQrSt');
    });

    it('extracts form id from published viewform url', () => {
      expect(
        extractGoogleFormId('https://docs.google.com/forms/d/e/1FAIpQLSeXYZ123456789/viewform'),
      ).toBe('1FAIpQLSeXYZ123456789');
    });

    it('accepts raw form id and rejects invalid inputs', () => {
      expect(extractGoogleFormId('1AbCdEfGhIjKlMnOpQrSt')).toBe('1AbCdEfGhIjKlMnOpQrSt');
      expect(extractGoogleFormId('https://example.com/not-a-form')).toBeNull();
      expect(extractGoogleFormId('')).toBeNull();
    });
  });

  describe('extractPrefillEntryId', () => {
    it('extracts entry.<id> from a prefilled Google Form link', () => {
      expect(
        extractPrefillEntryId(
          'https://docs.google.com/forms/d/e/1FAIpQLSe/viewform?usp=pp_url&entry.987654321=TOKEN',
        ),
      ).toBe('entry.987654321');
    });

    it('accepts raw entry id and returns null if missing', () => {
      expect(extractPrefillEntryId('entry.123456')).toBe('entry.123456');
      expect(extractPrefillEntryId('https://docs.google.com/forms/d/e/1FAIpQLSe/viewform')).toBeNull();
    });
  });

  describe('buildPrefilledFormUrl', () => {
    it('sets usp=pp_url and the entry parameter', () => {
      const url = buildPrefilledFormUrl(
        'https://docs.google.com/forms/d/e/1FAIpQLSe/viewform',
        'entry.111222',
        'tok.sig',
      );
      const parsed = new URL(url);
      expect(parsed.searchParams.get('usp')).toBe('pp_url');
      expect(parsed.searchParams.get('entry.111222')).toBe('tok.sig');
    });
  });

  describe('student form tokens', () => {
    it('signs and verifies a valid token', () => {
      const token = signStudentFormToken(
        { userId: 'clerk_1', assessmentId: 'asm_1', email: 'Student@MU.ac.zm', iat: 1000 },
        secret,
      );
      const verified = verifyStudentFormToken(token, secret);
      expect(verified).toEqual({
        userId: 'clerk_1',
        assessmentId: 'asm_1',
        email: 'student@mu.ac.zm',
        iat: 1000,
      });
    });

    it('rejects tampered token or wrong secret', () => {
      const token = signStudentFormToken({ userId: 'clerk_1', assessmentId: 'asm_1' }, secret);
      expect(verifyStudentFormToken(token, 'wrong-secret')).toBeNull();
      expect(verifyStudentFormToken(`${token}x`, secret)).toBeNull();
      expect(verifyStudentFormToken('not-a-token', secret)).toBeNull();
    });
  });

  describe('verifyWebhookSignature', () => {
    it('accepts valid raw hex and sha256= prefixed HMAC-SHA256 signatures', () => {
      const raw = JSON.stringify({ hello: 'world' });
      const sig = createHmac('sha256', secret).update(raw, 'utf8').digest('hex');
      expect(verifyWebhookSignature(raw, sig, secret)).toBe(true);
      expect(verifyWebhookSignature(raw, `sha256=${sig}`, secret)).toBe(true);
    });

    it('rejects invalid, missing, or modified-body signatures', () => {
      const raw = JSON.stringify({ hello: 'world' });
      const sig = createHmac('sha256', secret).update(raw, 'utf8').digest('hex');
      expect(verifyWebhookSignature(raw + ' ', sig, secret)).toBe(false);
      expect(verifyWebhookSignature(raw, '0'.repeat(64), secret)).toBe(false);
      expect(verifyWebhookSignature(raw, null, secret)).toBe(false);
    });
  });

  describe('isRequestTimestampFresh', () => {
    it('accepts timestamps within 5 minutes and rejects stale ones', () => {
      const now = Date.UTC(2026, 11, 26, 15, 0, 0);
      expect(isRequestTimestampFresh(new Date(now - 4 * 60_000).toISOString(), now)).toBe(true);
      expect(isRequestTimestampFresh(new Date(now - 5 * 60_000).toISOString(), now)).toBe(true);
      expect(isRequestTimestampFresh(new Date(now - 5 * 60_000 - 1000).toISOString(), now)).toBe(false);
      expect(isRequestTimestampFresh('invalid', now)).toBe(false);
      expect(isRequestTimestampFresh(undefined, now)).toBe(false);
    });
  });
});
