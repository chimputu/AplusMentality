import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ privateDownloadUrl: vi.fn() }));

vi.mock('@/lib/cloudinary', () => ({
  default: { utils: { private_download_url: mocks.privateDownloadUrl } },
}));

describe('private tutor document URLs', () => {
  beforeEach(() => {
    mocks.privateDownloadUrl.mockReset().mockReturnValue('https://media.example.test/private-document');
  });

  it('creates an expiring authenticated Cloudinary download URL using the stored format', async () => {
    const { createPrivateTutorDocumentUrl } = await import('./tutor-documents');

    const url = createPrivateTutorDocumentUrl(
      'tutor-applications/user-a/identity/nrc-front',
      'https://res.cloudinary.com/example/image/upload/v1234/nrc-front.png',
    );

    expect(url).toBe('https://media.example.test/private-document');
    expect(mocks.privateDownloadUrl).toHaveBeenCalledWith(
      'tutor-applications/user-a/identity/nrc-front',
      'png',
      expect.objectContaining({
        resource_type: 'image',
        type: 'authenticated',
        expires_at: expect.any(Number),
      }),
    );
    const options = mocks.privateDownloadUrl.mock.calls[0][2];
    expect(options.expires_at).toBeGreaterThan(Math.floor(Date.now() / 1000));
    expect(options.expires_at).toBeLessThanOrEqual(Math.floor(Date.now() / 1000) + 300);
  });

  it('binds private asset IDs to the applicant and exact document purpose', async () => {
    const { isOwnedPrivateTutorDocument } = await import('./tutor-documents');

    expect(isOwnedPrivateTutorDocument(
      'tutor-applications/user-a/identity/nrc-front/file',
      'user-a',
      'nrc-front',
    )).toBe(true);
    expect(isOwnedPrivateTutorDocument(
      'tutor-applications/user-b/identity/nrc-front/file',
      'user-a',
      'nrc-front',
    )).toBe(false);
    expect(isOwnedPrivateTutorDocument(
      'tutor-applications/user-a/academic/records/file',
      'user-a',
      'cv',
    )).toBe(false);
  });
});