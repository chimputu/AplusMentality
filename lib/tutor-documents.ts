import cloudinary from '@/lib/cloudinary';

export const PRIVATE_TUTOR_DOCUMENTS = {
  'profile-photo': 'identity/profile-photo',
  cv: 'cv',
  'nrc-front': 'identity/nrc-front',
  'nrc-back': 'identity/nrc-back',
  'grade12-results': 'academic/grade12-results',
  'academic-records': 'academic/records',
} as const;

export type PrivateTutorDocumentType = keyof typeof PRIVATE_TUTOR_DOCUMENTS;

export const PRIVATE_TUTOR_DOCUMENT_TYPES = Object.keys(
  PRIVATE_TUTOR_DOCUMENTS,
) as PrivateTutorDocumentType[];

export const isPrivateTutorDocumentType = (value: string): value is PrivateTutorDocumentType =>
  Object.prototype.hasOwnProperty.call(PRIVATE_TUTOR_DOCUMENTS, value);

export const PRIVATE_TUTOR_DOCUMENT_FIELDS = {
  'profile-photo': {
    publicIdField: 'profilePhotoPublicId',
    urlField: 'profilePhotoUrl',
    fallbackFormat: 'jpg',
  },
  cv: {
    publicIdField: 'cvPublicId',
    urlField: 'cvUrl',
    fallbackFormat: 'pdf',
  },
  'nrc-front': {
    publicIdField: 'nrcFrontPublicId',
    urlField: 'nrcFrontUrl',
    fallbackFormat: 'jpg',
  },
  'nrc-back': {
    publicIdField: 'nrcBackPublicId',
    urlField: 'nrcBackUrl',
    fallbackFormat: 'jpg',
  },
  'grade12-results': {
    publicIdField: 'grade12ResultsPublicId',
    urlField: 'grade12ResultsUrl',
    fallbackFormat: 'pdf',
  },
  'academic-records': {
    publicIdField: 'academicRecordsPublicId',
    urlField: 'academicRecordsUrl',
    fallbackFormat: 'pdf',
  },
} as const satisfies Record<
  PrivateTutorDocumentType,
  {
    publicIdField: PrivateTutorDocumentPublicIdField;
    urlField: PrivateTutorDocumentUrlField;
    fallbackFormat: string;
  }
>;

export type PrivateTutorDocumentPublicIdField =
  | 'profilePhotoPublicId'
  | 'cvPublicId'
  | 'nrcFrontPublicId'
  | 'nrcBackPublicId'
  | 'grade12ResultsPublicId'
  | 'academicRecordsPublicId';

export type PrivateTutorDocumentUrlField =
  | 'profilePhotoUrl'
  | 'cvUrl'
  | 'nrcFrontUrl'
  | 'nrcBackUrl'
  | 'grade12ResultsUrl'
  | 'academicRecordsUrl';

export const PRIVATE_TUTOR_DOCUMENT_STORAGE_FIELDS = [
  'cvUrl',
  'cvPublicId',
  'profilePhotoUrl',
  'profilePhotoPublicId',
  'nrcFrontUrl',
  'nrcFrontPublicId',
  'nrcBackUrl',
  'nrcBackPublicId',
  'grade12ResultsUrl',
  'grade12ResultsPublicId',
  'academicRecordsUrl',
  'academicRecordsPublicId',
] as const;

export type TutorApplicationDocumentFields = {
  userId: string;
} & Partial<
  Record<PrivateTutorDocumentPublicIdField | PrivateTutorDocumentUrlField, string | null>
>;

const LEGACY_PUBLIC_APPLICATION_PREFIXES = [
  'aplusmentality/tutor-applications/',
  'aplusmentality/tutor-documents/',
] as const;

const LEGACY_PUBLIC_PROFILE_PHOTO_PREFIX = 'aplus/tutor-profile-photos/';

const SUPPORTED_DOCUMENT_FORMATS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp']);

export function isOwnedPrivateTutorDocument(
  publicId: string,
  userId: string,
  documentType: PrivateTutorDocumentType,
) {
  const expectedPrefix = `tutor-applications/${userId}/${PRIVATE_TUTOR_DOCUMENTS[documentType]}/`;
  return publicId.startsWith(expectedPrefix) && publicId.length > expectedPrefix.length;
}

function isOwnedLegacyPublicTutorDocument(
  publicId: string,
  userId: string,
  documentType: PrivateTutorDocumentType,
) {
  if (documentType === 'profile-photo') {
    if (
      publicId.startsWith(LEGACY_PUBLIC_PROFILE_PHOTO_PREFIX) &&
      publicId.length > LEGACY_PUBLIC_PROFILE_PHOTO_PREFIX.length
    ) {
      return true;
    }
  }

  return LEGACY_PUBLIC_APPLICATION_PREFIXES.some((prefix) => {
    const expectedPrefix = `${prefix}${userId}/`;
    return publicId.startsWith(expectedPrefix) && publicId.length > expectedPrefix.length;
  });
}

function normalizeDocumentFormat(format: string | null | undefined) {
  if (!format) return null;
  const normalized = format.toLowerCase();
  if (!SUPPORTED_DOCUMENT_FORMATS.has(normalized)) return null;
  return normalized === 'jpeg' ? 'jpg' : normalized;
}

function formatFromPublicIdSuffix(publicId: string) {
  const suffix = publicId.match(/-([a-z0-9]+)$/i)?.[1];
  return normalizeDocumentFormat(suffix);
}

function formatFromSourceUrl(sourceUrl: string | null | undefined) {
  if (!sourceUrl) return null;
  try {
    const extension = new URL(sourceUrl).pathname.match(/\.([a-z0-9]+)$/i)?.[1];
    return normalizeDocumentFormat(extension);
  } catch {
    return null;
  }
}

export function createPrivateTutorDocumentUrl(
  publicId: string,
  sourceUrl: string | null | undefined,
  fallbackFormat = 'pdf',
) {
  const format =
    formatFromPublicIdSuffix(publicId) ??
    formatFromSourceUrl(sourceUrl) ??
    normalizeDocumentFormat(fallbackFormat) ??
    'pdf';

  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: 'image',
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + 5 * 60,
  });
}

function createLegacyPublicTutorDocumentUrl(publicId: string) {
  return cloudinary.url(publicId, {
    resource_type: 'image',
    type: 'upload',
    secure: true,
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

  // Applications submitted before F-04 stored public assets under retired
  // folders. Derive the URL from the stored public ID rather than trusting an
  // arbitrary stored URL; the legacy asset itself is not mutated.
  if (isOwnedLegacyPublicTutorDocument(publicId, userId, 'profile-photo')) {
    return createLegacyPublicTutorDocumentUrl(publicId);
  }

  return null;
}

export function isTutorApplicationDocumentAvailable(
  application: TutorApplicationDocumentFields,
  documentType: PrivateTutorDocumentType,
) {
  const { publicIdField } = PRIVATE_TUTOR_DOCUMENT_FIELDS[documentType];
  const publicId = application[publicIdField];
  if (!publicId) return false;

  return (
    isOwnedPrivateTutorDocument(publicId, application.userId, documentType) ||
    isOwnedLegacyPublicTutorDocument(publicId, application.userId, documentType)
  );
}

export function resolveTutorApplicationDocumentUrl(
  application: TutorApplicationDocumentFields,
  documentType: PrivateTutorDocumentType,
) {
  const { publicIdField, urlField, fallbackFormat } = PRIVATE_TUTOR_DOCUMENT_FIELDS[documentType];
  const publicId = application[publicIdField];
  if (!publicId) return null;

  if (isOwnedPrivateTutorDocument(publicId, application.userId, documentType)) {
    return createPrivateTutorDocumentUrl(publicId, application[urlField], fallbackFormat);
  }

  if (isOwnedLegacyPublicTutorDocument(publicId, application.userId, documentType)) {
    return createLegacyPublicTutorDocumentUrl(publicId);
  }

  return null;
}

export function createTutorDocumentAccessUrls(
  applicationId: string,
  application: TutorApplicationDocumentFields,
) {
  const documents = {} as Record<PrivateTutorDocumentType, string | null>;
  for (const documentType of PRIVATE_TUTOR_DOCUMENT_TYPES) {
    documents[documentType] = isTutorApplicationDocumentAvailable(application, documentType)
      ? `/api/tutor-applications/${encodeURIComponent(applicationId)}/documents/${documentType}`
      : null;
  }
  return documents;
}
