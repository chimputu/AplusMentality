import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  privateDownloadUrl: vi.fn(),
  publicUrl: vi.fn(),
}));

vi.mock('@/lib/cloudinary', () => ({
  default: {
    utils: { private_download_url: mocks.privateDownloadUrl },
    url: mocks.publicUrl,
  },
}));

describe('private tutor document URLs', () => {
  beforeEach(() => {
    mocks.privateDownloadUrl.mockReset().mockReturnValue('https://media.example.test/private-document');
    mocks.publicUrl.mockReset().mockReturnValue('https://res.cloudinary.com/example/image/upload/legacy-photo');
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
    expect(isOwnedPrivateTutorDocument(
      'tutor-applications/user-a/identity/profile-photo/file',
      'user-a',
      'profile-photo',
    )).toBe(true);
    expect(isOwnedPrivateTutorDocument(
      'tutor-applications/user-b/identity/profile-photo/file',
      'user-a',
      'profile-photo',
    )).toBe(false);
  });

  it('resolves only owned private or retired public-folder avatar sources', async () => {
    const { createTutorAvatarSourceUrl } = await import('./tutor-documents');

    expect(createTutorAvatarSourceUrl(
      'user-a',
      'tutor-applications/user-a/identity/profile-photo/file',
      'https://res.cloudinary.com/example/image/authenticated/v1/photo',
    )).toBe('https://media.example.test/private-document');
    expect(mocks.privateDownloadUrl).toHaveBeenCalledWith(
      'tutor-applications/user-a/identity/profile-photo/file',
      'jpg',
      expect.objectContaining({ type: 'authenticated', resource_type: 'image' }),
    );

    expect(createTutorAvatarSourceUrl(
      'user-a',
      'aplus/tutor-profile-photos/legacy-photo',
      'https://example.test/ignored',
    )).toBe('https://res.cloudinary.com/example/image/upload/legacy-photo');
    expect(mocks.publicUrl).toHaveBeenCalledWith(
      'aplus/tutor-profile-photos/legacy-photo',
      { resource_type: 'image', type: 'upload', secure: true },
    );

    expect(createTutorAvatarSourceUrl(
      'user-a',
      'tutor-applications/user-b/identity/profile-photo/file',
      'https://example.test/untrusted',
    )).toBeNull();
    expect(createTutorAvatarSourceUrl(
      'user-a',
      'https://example.test/untrusted',
      'https://example.test/untrusted',
    )).toBeNull();
  });

  it('infers document format from publicId suffix when stored URL is omitted and builds internal access paths', async () => {
    const {
      createTutorDocumentAccessUrls,
      resolveTutorApplicationDocumentUrl,
    } = await import('./tutor-documents');

    const application = {
      userId: 'user-a',
      profilePhotoPublicId: 'tutor-applications/user-a/identity/profile-photo/photo-webp',
      profilePhotoUrl: null,
      cvPublicId: 'tutor-applications/user-a/cv/resume-pdf',
      cvUrl: null,
      nrcFrontPublicId: 'aplusmentality/tutor-documents/user-a/legacy-front',
      nrcFrontUrl: 'https://attacker.example/ignored',
      nrcBackPublicId: 'tutor-applications/user-b/identity/nrc-back/foreign-png',
      nrcBackUrl: null,
    };

    expect(createTutorDocumentAccessUrls('app-42', application)).toEqual({
      'profile-photo': '/api/tutor-applications/app-42/documents/profile-photo',
      cv: '/api/tutor-applications/app-42/documents/cv',
      'nrc-front': '/api/tutor-applications/app-42/documents/nrc-front',
      'nrc-back': null,
      'grade12-results': null,
      'academic-records': null,
    });

    expect(resolveTutorApplicationDocumentUrl(application, 'profile-photo')).toBe(
      'https://media.example.test/private-document',
    );
    expect(mocks.privateDownloadUrl).toHaveBeenCalledWith(
      'tutor-applications/user-a/identity/profile-photo/photo-webp',
      'webp',
      expect.objectContaining({ type: 'authenticated', resource_type: 'image' }),
    );

    expect(resolveTutorApplicationDocumentUrl(application, 'nrc-front')).toBe(
      'https://res.cloudinary.com/example/image/upload/legacy-photo',
    );
    expect(resolveTutorApplicationDocumentUrl(application, 'nrc-back')).toBeNull();
  });
});