import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  headers: vi.fn(),
  revalidatePath: vi.fn(),
  userFindUnique: vi.fn(),
  userFindMany: vi.fn(),
  applicationFindUnique: vi.fn(),
  applicationCreate: vi.fn(),
  transaction: vi.fn(),
  tx: {
    tutorApplication: { update: vi.fn() },
    user: { update: vi.fn() },
    tutor: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    course: { findMany: vi.fn(), updateMany: vi.fn() },
    tutorSpecialty: { createMany: vi.fn() },
  },
  writeSecurityAuditEvent: vi.fn(),
  mirrorUserRoleMetadataToClerk: vi.fn(),
  updateUserClerkOrgRole: vi.fn(),
  createApprovedEmail: vi.fn(),
  sendTutorApplicationEmail: vi.fn(),
  privateDownloadUrl: vi.fn(),
  cloudinaryUrl: vi.fn(),
  cloudinaryUpload: vi.fn(),
  cloudinaryUploadStream: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('next/headers', () => ({ headers: mocks.headers }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique, findMany: mocks.userFindMany },
    tutorApplication: {
      findUnique: mocks.applicationFindUnique,
      create: mocks.applicationCreate,
    },
    $transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/retry', () => ({ withRetry: (fn: () => unknown) => fn() }));
vi.mock('@/lib/security/audit', () => ({
  writeSecurityAuditEvent: mocks.writeSecurityAuditEvent,
}));
vi.mock('@/lib/email', () => ({
  sendTutorApplicationEmail: mocks.sendTutorApplicationEmail,
  createSubmittedEmail: vi.fn(),
  createApprovedEmail: mocks.createApprovedEmail,
  createRejectedEmail: vi.fn(),
}));
vi.mock('@/lib/clerk-org', () => ({ updateUserClerkOrgRole: mocks.updateUserClerkOrgRole }));
vi.mock('@/lib/clerk/safety', () => ({
  mirrorUserRoleMetadataToClerk: mocks.mirrorUserRoleMetadataToClerk,
}));
vi.mock('cloudinary', () => ({
  v2: {
    config: vi.fn(),
    uploader: {
      upload: mocks.cloudinaryUpload,
      upload_stream: mocks.cloudinaryUploadStream,
    },
    utils: { private_download_url: mocks.privateDownloadUrl },
    url: mocks.cloudinaryUrl,
  },
}));

import {
  approveTutorApplication,
  getMyTutorApplication,
  getTutorApplication,
  submitTutorApplication,
} from './tutor-application';

const PRIVATE_PHOTO_URL =
  'https://res.cloudinary.com/example/image/authenticated/v1/private-application-photo';
const PRIVATE_PHOTO_PUBLIC_ID =
  'tutor-applications/user-1/identity/profile-photo/asset-1';

function makeApplication(overrides: Record<string, unknown> = {}) {
  return {
    id: 'app-1',
    userId: 'user-1',
    institutionId: 'inst-1',
    fullName: 'Jane Doe',
    email: 'jane@example.com',
    phone: null,
    teachingPhilosophy: 'Teaching philosophy',
    experienceYears: 3,
    profilePhotoUrl: PRIVATE_PHOTO_URL,
    profilePhotoPublicId: PRIVATE_PHOTO_PUBLIC_ID,
    status: 'PENDING',
    ...overrides,
  };
}

function setupApproval(applicationOverrides: Record<string, unknown> = {}) {
  const application = makeApplication(applicationOverrides);

  mocks.auth.mockResolvedValue({ userId: 'clerk-admin' });
  mocks.headers.mockResolvedValue({ get: () => 'req-123' });
  mocks.userFindUnique
    .mockResolvedValueOnce({
      id: 'admin-1',
      role: 'ADMIN',
      institutionId: 'inst-1',
      clerkId: 'clerk-admin',
    })
    .mockResolvedValueOnce({
      clerkId: 'clerk-jane',
      role: 'TUTOR',
      institutionId: 'inst-1',
    });
  mocks.applicationFindUnique
    .mockResolvedValueOnce(application)
    .mockResolvedValueOnce({
      ...application,
      user: { id: 'user-1', clerkId: 'clerk-jane', email: 'jane@example.com' },
      institution: { id: 'inst-1', name: 'Test University', shortName: 'TU', clerkOrgId: 'org-1' },
      offerings: [],
    });

  mocks.privateDownloadUrl.mockReturnValue(
    'https://res.cloudinary.com/example/image/download/signed-private-photo',
  );
  mocks.cloudinaryUrl.mockReturnValue(
    'https://res.cloudinary.com/example/image/upload/legacy-public-photo',
  );
  mocks.cloudinaryUpload.mockImplementation(
    async (_sourceUrl: string, options: { public_id: string }) => ({
      secure_url: `https://res.cloudinary.com/example/image/upload/tutors/profiles/${options.public_id}.png`,
      public_id: `tutors/profiles/${options.public_id}`,
    }),
  );

  mocks.transaction.mockImplementation(async (callback: (tx: typeof mocks.tx) => unknown) =>
    callback(mocks.tx),
  );
  mocks.tx.tutorApplication.update.mockResolvedValue({});
  mocks.tx.user.update.mockResolvedValue({});
  mocks.tx.tutor.findUnique.mockResolvedValue(null);
  mocks.tx.tutor.create.mockResolvedValue({ id: 'tutor-new' });
  mocks.tx.tutor.update.mockResolvedValue({});
  mocks.tx.course.findMany.mockResolvedValue([]);
  mocks.tx.course.updateMany.mockResolvedValue({});
  mocks.tx.tutorSpecialty.createMany.mockResolvedValue({});
  mocks.createApprovedEmail.mockReturnValue({ type: 'approved' });
  mocks.sendTutorApplicationEmail.mockResolvedValue({ success: true });
  mocks.updateUserClerkOrgRole.mockResolvedValue({ success: true });

  return application;
}

describe('submitTutorApplication profile photo ownership', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ userId: 'clerk-jane' });
    mocks.userFindUnique.mockResolvedValue({ id: 'user-1' });
  });

  function validApplication(profilePhotoPublicId: string) {
    return {
      fullName: 'Jane Doe',
      email: 'jane@example.com',
      phone: '',
      experienceYears: 3,
      institutionId: 'inst-1',
      teachingPhilosophy: 'A teaching philosophy that is comfortably over fifty characters long.',
      profilePhotoUrl:
        'https://res.cloudinary.com/example/image/authenticated/v1/photo.png',
      profilePhotoPublicId,
      nrcFrontUrl: 'https://res.cloudinary.com/example/image/authenticated/v1/front.png',
      nrcFrontPublicId: 'tutor-applications/user-1/identity/nrc-front/front',
      nrcBackUrl: 'https://res.cloudinary.com/example/image/authenticated/v1/back.png',
      nrcBackPublicId: 'tutor-applications/user-1/identity/nrc-back/back',
      nrcNumber: '',
      grade12School: 'Test School',
      grade12Year: 2020,
      grade12ResultsUrl: '',
      grade12ResultsPublicId: '',
      grade12Summary: 'Grade 12 summary',
      currentInstitution: '',
      currentProgramme: '',
      academicRecordsUrl: '',
      academicRecordsPublicId: '',
      academicSummary: '',
      references: [
        { fullName: 'Ref One', relationship: 'Teacher', email: 'ref1@example.com' },
        { fullName: 'Ref Two', relationship: 'Mentor', email: 'ref2@example.com' },
      ],
      offerings: [
        {
          title: 'Mathematics',
          description: 'A detailed mathematics course offering description.',
          level: 'Beginner',
          priceZMW: 100,
          durationMinutes: 60,
          maxStudentsPerSession: 1,
          modes: ['ONLINE'],
        },
      ],
      teachingModes: ['ONLINE'],
      hourlyRateZMW: 100,
      minimumBookingHours: 1,
      isReadyToTeach: true,
      cvUrl: '',
      cvPublicId: '',
      physicalLocation: '',
    };
  }

  it('rejects profile photos uploaded under another user or the retired public folder', async () => {
    const foreign = await submitTutorApplication(
      validApplication('tutor-applications/user-2/identity/profile-photo/asset'),
    );
    const legacyPublic = await submitTutorApplication(
      validApplication('aplus/tutor-profile-photos/legacy-photo'),
    );

    expect(foreign).toEqual({
      success: false,
      error: 'Please re-upload your private documents before submitting.',
    });
    expect(legacyPublic).toEqual({
      success: false,
      error: 'Please re-upload your private documents before submitting.',
    });
    expect(mocks.applicationFindUnique).not.toHaveBeenCalled();
  });

  it('accepts publicId-only document fields and persists null for all raw Cloudinary URL columns', async () => {
    mocks.applicationFindUnique.mockResolvedValue(null);
    mocks.applicationCreate.mockResolvedValue({ id: 'app-new', institutionId: 'inst-1' });
    mocks.userFindMany.mockResolvedValue([]);

    const payload = {
      ...validApplication(PRIVATE_PHOTO_PUBLIC_ID),
      profilePhotoUrl: '',
      nrcFrontUrl: '',
      nrcBackUrl: '',
      cvUrl: '',
      cvPublicId: 'tutor-applications/user-1/cv/resume-pdf',
    };

    const result = await submitTutorApplication(payload);

    expect(result).toEqual({ success: true, applicationId: 'app-new' });
    expect(mocks.applicationCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          profilePhotoUrl: null,
          profilePhotoPublicId: PRIVATE_PHOTO_PUBLIC_ID,
          nrcFrontUrl: null,
          nrcFrontPublicId: 'tutor-applications/user-1/identity/nrc-front/front',
          nrcBackUrl: null,
          nrcBackPublicId: 'tutor-applications/user-1/identity/nrc-back/back',
          cvUrl: null,
          cvPublicId: 'tutor-applications/user-1/cv/resume-pdf',
          grade12ResultsUrl: null,
          academicRecordsUrl: null,
        }),
      }),
    );
  });
});

describe('getTutorApplication and getMyTutorApplication document sanitization', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('strips raw publicIds and Cloudinary URLs and returns authenticated internal document routes', async () => {
    const dbApplication = makeApplication({
      cvPublicId: 'tutor-applications/user-1/cv/resume-pdf',
      cvUrl: 'https://res.cloudinary.com/example/image/authenticated/v1/resume.pdf',
      nrcFrontPublicId: 'tutor-applications/user-1/identity/nrc-front/front-png',
      nrcFrontUrl: 'https://res.cloudinary.com/example/image/authenticated/v1/front.png',
      nrcBackPublicId: 'tutor-applications/other-user/identity/nrc-back/tampered',
      nrcBackUrl: 'https://attacker.example/tampered.png',
      references: [],
      offerings: [],
      institution: { id: 'inst-1', name: 'Test University', shortName: 'TU' },
      user: {
        id: 'user-1',
        clerkId: 'clerk-jane',
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'jane@example.com',
        imageUrl: null,
        role: 'STUDENT',
        institutionId: 'inst-1',
      },
    });

    mocks.auth.mockResolvedValue({ userId: 'clerk-admin' });
    mocks.userFindUnique.mockResolvedValue({
      id: 'admin-1',
      role: 'ADMIN',
      institutionId: 'inst-1',
      clerkId: 'clerk-admin',
    });
    mocks.applicationFindUnique.mockResolvedValue(dbApplication);

    const adminView = await getTutorApplication('app-1');
    expect(adminView).toBeTruthy();
    expect(adminView).not.toHaveProperty('profilePhotoPublicId');
    expect(adminView).not.toHaveProperty('cvPublicId');
    expect(adminView).not.toHaveProperty('nrcFrontPublicId');
    expect(adminView).not.toHaveProperty('nrcBackPublicId');
    expect(adminView?.profilePhotoUrl).toBe('/api/tutor-applications/app-1/documents/profile-photo');
    expect(adminView?.cvUrl).toBe('/api/tutor-applications/app-1/documents/cv');
    expect(adminView?.nrcFrontUrl).toBe('/api/tutor-applications/app-1/documents/nrc-front');
    expect(adminView?.nrcBackUrl).toBeNull();
    expect(mocks.privateDownloadUrl).not.toHaveBeenCalled();

    mocks.auth.mockResolvedValue({ userId: 'clerk-jane' });
    mocks.userFindUnique.mockResolvedValue({ id: 'user-1', role: 'STUDENT' });
    mocks.applicationFindUnique.mockResolvedValue(dbApplication);

    const applicantView = await getMyTutorApplication();
    expect(applicantView?.cvUrl).toBe('/api/tutor-applications/app-1/documents/cv');
    expect(applicantView?.nrcBackUrl).toBeNull();
    expect(applicantView).not.toHaveProperty('cvPublicId');
  });
});

describe('approveTutorApplication profile photo promotion', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('uploads a resized public derivative with a random ID and stores its public ID on the new Tutor', async () => {
    const application = setupApproval();

    const result = await approveTutorApplication({ applicationId: 'app-1' });

    expect(result).toEqual({ success: true });
    expect(mocks.privateDownloadUrl).toHaveBeenCalledWith(
      PRIVATE_PHOTO_PUBLIC_ID,
      'jpg',
      expect.objectContaining({
        resource_type: 'image',
        type: 'authenticated',
        expires_at: expect.any(Number),
      }),
    );
    expect(mocks.cloudinaryUpload).toHaveBeenCalledTimes(1);

    const [sourceUrl, options] = mocks.cloudinaryUpload.mock.calls[0];
    expect(sourceUrl).toBe(
      'https://res.cloudinary.com/example/image/download/signed-private-photo',
    );
    expect(sourceUrl).not.toBe(PRIVATE_PHOTO_URL);
    expect(options).toMatchObject({
      folder: 'tutors/profiles',
      public_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      overwrite: false,
      resource_type: 'image',
      type: 'upload',
      transformation: [
        { width: 400, height: 400, crop: 'fill', gravity: 'face' },
        { quality: 'auto', fetch_format: 'auto' },
      ],
    });

    const derivativeUrl = `https://res.cloudinary.com/example/image/upload/tutors/profiles/${options.public_id}.png`;
    const derivativePublicId = `tutors/profiles/${options.public_id}`;

    expect(mocks.tx.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: expect.objectContaining({
        role: 'TUTOR',
        clerkOrgRole: 'org:tutor',
        isVerifiedTutor: true,
        imageUrl: derivativeUrl,
      }),
    });
    expect(mocks.tx.tutor.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        avatarUrl: derivativeUrl,
        profileImagePublicId: derivativePublicId,
      }),
    });
    expect(mocks.tx.user.update.mock.calls[0][0].data.imageUrl).not.toBe(
      application.profilePhotoUrl,
    );
    expect(mocks.tx.tutor.create.mock.calls[0][0].data.avatarUrl).not.toContain('/authenticated/');
  });

  it('does not reuse the private application photo URL when derivative preparation fails', async () => {
    setupApproval();
    mocks.cloudinaryUpload.mockRejectedValue(new Error('cloudinary unavailable'));

    await expect(approveTutorApplication({ applicationId: 'app-1' })).rejects.toThrow(
      'Failed to prepare tutor profile photo',
    );
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.tx.user.update).not.toHaveBeenCalled();
    expect(mocks.tx.tutor.create).not.toHaveBeenCalled();
  });

  it('derives a legacy public-folder photo URL from its public ID instead of trusting the stored URL', async () => {
    setupApproval({
      profilePhotoPublicId: 'aplus/tutor-profile-photos/legacy-photo',
      profilePhotoUrl: 'https://attacker.example/private-photo',
    });

    const result = await approveTutorApplication({ applicationId: 'app-1' });

    expect(result).toEqual({ success: true });
    expect(mocks.privateDownloadUrl).not.toHaveBeenCalled();
    expect(mocks.cloudinaryUrl).toHaveBeenCalledWith('aplus/tutor-profile-photos/legacy-photo', {
      resource_type: 'image',
      type: 'upload',
      secure: true,
    });
    expect(mocks.cloudinaryUpload.mock.calls[0][0]).toBe(
      'https://res.cloudinary.com/example/image/upload/legacy-public-photo',
    );
  });
});
