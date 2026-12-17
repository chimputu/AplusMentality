import cloudinary from '@/lib/cloudinary';

export const PRIVATE_TUTOR_DOCUMENTS = {
  'profile-photo': 'identity/profile-photo',
  cv: 'cv',
  'nrc-front': 'identity/nrc-front',
  'nrc-back': 'identity/nrc-back',
  'grade12-results': 'academic/grade12-results',
  'academic-records': 'academic/records',
} as const;

export const isPrivateTutorDocumentType = (value: string): value is PrivateTutorDocumentType =>
  Object.prototype.hasOwnProperty.call(PRIVATE_TUTOR_DOCUMENTS, value);

export type PrivateTutorDocumentType = keyof typeof PRIVATE_TUTOR_DOCUMENTS;

export function isOwnedPrivateTutorDocument(
  publicId: string,
  userId: string,
  documentType: PrivateTutorDocumentType,
) {
  const expectedPrefix = `tutor-applications/${userId}/${PRIVATE_TUTOR_DOCUMENTS[documentType]}/`;
  return publicId.startsWith(expectedPrefix);
}

export function createPrivateTutorDocumentUrl(
  publicId: string,
  sourceUrl: string | null | undefined,
  fallbackFormat = 'pdf',
) {
  let format = fallbackFormat;
  if (sourceUrl) {
    try {
      const pathname = new URL(sourceUrl).pathname;
      const extension = pathname.match(/\.([a-z0-9]+)$/i)?.[1];
      if (extension && ['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(extension.toLowerCase())) {
        format = extension.toLowerCase();
      }
    } catch {
      format = fallbackFormat;
    }
  }

  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: 'image',
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + 5 * 60,
  });
}

export function createTutorAvatarSourceUrl(
  userId: string,
  publicId: string | null | undefined,
  sourceUrl: string | null | undefined,
) {
  if (!publicId) return null;

  if (isOwnedPrivateTutorDocument(publicId, userId, 'profile-photo')) {
    return createPrivateTutorDocumentUrl(publicId, sourceUrl, 'jpg');
  }

  // Applications submitted before F-04 stored a public `upload` photo under the
  // retired public folder. Derive the URL from the stored public ID rather than
  // trusting an arbitrary stored URL; the legacy asset itself is not mutated.
  if (publicId.startsWith('aplus/tutor-profile-photos/')) {
    return cloudinary.url(publicId, {
      resource_type: 'image',
      type: 'upload',
      secure: true,
    });
  }

  return null;
}

export function createPrivateTutorDocumentUrls(application: {
  cvPublicId?: string | null;
  cvUrl?: string | null;
  nrcFrontPublicId?: string | null;
  nrcFrontUrl?: string | null;
  nrcBackPublicId?: string | null;
  nrcBackUrl?: string | null;
  grade12ResultsPublicId?: string | null;
  grade12ResultsUrl?: string | null;
  academicRecordsPublicId?: string | null;
  academicRecordsUrl?: string | null;
}) {
  return {
    cvUrl: application.cvPublicId
      ? createPrivateTutorDocumentUrl(application.cvPublicId, application.cvUrl)
      : null,
    nrcFrontUrl: application.nrcFrontPublicId
      ? createPrivateTutorDocumentUrl(application.nrcFrontPublicId, application.nrcFrontUrl)
      : null,
    nrcBackUrl: application.nrcBackPublicId
      ? createPrivateTutorDocumentUrl(application.nrcBackPublicId, application.nrcBackUrl)
      : null,
    grade12ResultsUrl: application.grade12ResultsPublicId
      ? createPrivateTutorDocumentUrl(application.grade12ResultsPublicId, application.grade12ResultsUrl)
      : null,
    academicRecordsUrl: application.academicRecordsPublicId
      ? createPrivateTutorDocumentUrl(application.academicRecordsPublicId, application.academicRecordsUrl)
      : null,
  };
}