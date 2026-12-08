import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  headers: vi.fn(),
  verify: vi.fn(),
  userFindUnique: vi.fn(),
  userDelete: vi.fn(),
  materialFindMany: vi.fn(),
  transaction: vi.fn(),
  cloudinaryDestroy: vi.fn(),
  abortPrivateMultipartUpload: vi.fn(),
  deletePrivateObject: vi.fn(),
  releaseMaterialStorage: vi.fn(),
  tx: {
    user: { updateMany: vi.fn() },
    organizationMembership: { updateMany: vi.fn() },
    notification: { deleteMany: vi.fn() },
    savedBook: { deleteMany: vi.fn() },
    chatConversation: { deleteMany: vi.fn() },
    tutorRequest: { deleteMany: vi.fn() },
    institutionChangeRequest: { updateMany: vi.fn() },
    pendingUpload: { updateMany: vi.fn() },
    quizSubmission: { updateMany: vi.fn() },
    testSubmission: { updateMany: vi.fn() },
    assignmentSubmission: { updateMany: vi.fn() },
    assessmentAttempt: { updateMany: vi.fn() },
    formResponse: { updateMany: vi.fn() },
    tutorReference: { deleteMany: vi.fn() },
    tutorOffering: { deleteMany: vi.fn() },
    tutorApplication: { updateMany: vi.fn() },
    tutorSpecialty: { deleteMany: vi.fn() },
    course: { updateMany: vi.fn() },
    tutor: { updateMany: vi.fn() },
    material: { updateMany: vi.fn(), deleteMany: vi.fn() },
    materialReport: { deleteMany: vi.fn(), updateMany: vi.fn() },
    materialBookmark: { deleteMany: vi.fn() },
    materialProgress: { deleteMany: vi.fn() },
    materialSelectedStudent: { deleteMany: vi.fn() },
    enrollment: { deleteMany: vi.fn() },
    securityAuditEvent: { createMany: vi.fn() },
  },
}));

vi.mock('next/headers', () => ({ headers: mocks.headers }));
vi.mock('svix', () => ({
  Webhook: class {
    verify = mocks.verify;
  },
}));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique, delete: mocks.userDelete },
    material: { findMany: mocks.materialFindMany },
    $transaction: mocks.transaction,
  },
}));
vi.mock('@/lib/materials/storage', () => ({
  abortPrivateMultipartUpload: mocks.abortPrivateMultipartUpload,
  deletePrivateObject: mocks.deletePrivateObject,
}));
vi.mock('@/lib/rate-limit', () => ({ releaseMaterialStorage: mocks.releaseMaterialStorage }));
vi.mock('@/lib/cloudinary', () => ({
  default: { uploader: { destroy: mocks.cloudinaryDestroy } },
}));

import { POST } from './route';

function makeUser() {
  return {
    id: 'database-user-id',
    clerkId: 'user_deleted_test',
    email: 'student@example.test',
    tutorApplication: {
      id: 'application-id',
      cvPublicId: 'private/cv',
      profilePhotoPublicId: 'private/profile',
      nrcFrontPublicId: null,
      nrcBackPublicId: null,
      grade12ResultsPublicId: null,
      academicRecordsPublicId: null,
    },
    tutorProfile: { id: 'tutor-id', profileImagePublicId: 'public/profile' },
  };
}

describe('POST /api/webhooks/clerk user deletion', () => {
  beforeEach(() => {
    vi.stubEnv('CLERK_WEBHOOK_SECRET', 'test-webhook-secret');
    mocks.headers.mockReset().mockResolvedValue(new Headers({
      'svix-id': 'test-event',
      'svix-timestamp': '1234567890',
      'svix-signature': 'test-signature',
    }));
    mocks.verify.mockReset().mockReturnValue({
      type: 'user.deleted',
      data: { id: 'user_deleted_test' },
    });
    mocks.userFindUnique.mockReset().mockResolvedValue(makeUser());
    mocks.userDelete.mockReset().mockResolvedValue({});
    mocks.materialFindMany.mockReset().mockResolvedValue([]);
    mocks.cloudinaryDestroy.mockReset().mockResolvedValue({ result: 'ok' });
    mocks.abortPrivateMultipartUpload.mockReset().mockResolvedValue(undefined);
    mocks.deletePrivateObject.mockReset().mockResolvedValue(undefined);
    mocks.releaseMaterialStorage.mockReset().mockResolvedValue(undefined);
    mocks.transaction.mockReset().mockImplementation(async (callback) => callback(mocks.tx));

    for (const operation of [
      mocks.tx.user.updateMany,
      mocks.tx.organizationMembership.updateMany,
      mocks.tx.notification.deleteMany,
      mocks.tx.savedBook.deleteMany,
      mocks.tx.chatConversation.deleteMany,
      mocks.tx.tutorRequest.deleteMany,
      mocks.tx.institutionChangeRequest.updateMany,
      mocks.tx.pendingUpload.updateMany,
      mocks.tx.quizSubmission.updateMany,
      mocks.tx.testSubmission.updateMany,
      mocks.tx.assignmentSubmission.updateMany,
      mocks.tx.assessmentAttempt.updateMany,
      mocks.tx.formResponse.updateMany,
      mocks.tx.tutorReference.deleteMany,
      mocks.tx.tutorOffering.deleteMany,
      mocks.tx.tutorApplication.updateMany,
      mocks.tx.tutorSpecialty.deleteMany,
      mocks.tx.course.updateMany,
      mocks.tx.tutor.updateMany,
      mocks.tx.material.updateMany,
      mocks.tx.material.deleteMany,
      mocks.tx.materialReport.deleteMany,
      mocks.tx.materialReport.updateMany,
      mocks.tx.materialBookmark.deleteMany,
      mocks.tx.materialProgress.deleteMany,
      mocks.tx.materialSelectedStudent.deleteMany,
      mocks.tx.enrollment.deleteMany,
      mocks.tx.securityAuditEvent.createMany,
    ]) {
      operation.mockReset().mockResolvedValue({ count: 0 });
    }
    mocks.tx.user.updateMany.mockResolvedValue({ count: 1 });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('returns a retryable response when database cleanup fails', async () => {
    mocks.userDelete.mockRejectedValueOnce(new Error('database unavailable'));
    mocks.transaction.mockRejectedValueOnce(new Error('database unavailable'));

    const response = await POST(new Request('https://example.test/api/webhooks/clerk', {
      method: 'POST',
      body: '{}',
    }));

    expect(response?.status).toBe(500);
  });

  it('anonymizes account identifiers, retains academic records, and deletes tutor assets idempotently', async () => {
    mocks.cloudinaryDestroy
      .mockResolvedValueOnce({ result: 'ok' })
      .mockResolvedValueOnce({ result: 'not found' })
      .mockResolvedValueOnce({ result: 'ok' });

    const response = await POST(new Request('https://example.test/api/webhooks/clerk', {
      method: 'POST',
      body: '{}',
    }));

    expect(response?.status).toBe(200);
    expect(mocks.cloudinaryDestroy).toHaveBeenCalledTimes(3);
    expect(mocks.cloudinaryDestroy).toHaveBeenCalledWith('private/cv', {
      resource_type: 'image',
      type: 'authenticated',
      invalidate: true,
    });
    expect(mocks.cloudinaryDestroy).toHaveBeenCalledWith('public/profile', {
      resource_type: 'image',
      type: 'upload',
      invalidate: true,
    });
    const anonymizedClerkId = mocks.tx.user.updateMany.mock.calls[0][0].data.clerkId;
    const anonymizedId = anonymizedClerkId.replace('deleted_', '');
    expect(mocks.tx.user.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'database-user-id', clerkId: 'user_deleted_test' },
      data: expect.objectContaining({
        clerkId: expect.stringMatching(/^deleted_[0-9a-f-]{36}$/),
        email: `deleted+${anonymizedId}@account-deleted.invalid`,
        firstName: null,
        lastName: null,
        name: null,
        imageUrl: null,
        institutionId: null,
        role: 'STUDENT',
      }),
    }));
    expect(mocks.tx.tutorApplication.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        fullName: 'Deleted user',
        cvPublicId: null,
        nrcNumber: null,
        grade12ResultsPublicId: null,
      }),
    }));
    expect(mocks.tx.enrollment.deleteMany).not.toHaveBeenCalled();
    expect(mocks.tx.course.updateMany).toHaveBeenCalledWith({
      where: { tutorId: 'tutor-id' },
      data: { tutorId: null },
    });
    expect(mocks.tx.securityAuditEvent.createMany).toHaveBeenCalledWith(expect.objectContaining({
      data: [expect.objectContaining({
        actorId: 'system:clerk-webhook',
        action: 'account.anonymized',
        entityType: 'user',
        entityId: 'database-user-id',
      })],
      skipDuplicates: true,
    }));
  });

  it('retains shared published materials and removes private or unapproved files and personal history', async () => {
    vi.stubEnv('CLOUDFLARE_R2_ACCOUNT_ID', 'test-r2-account');
    mocks.materialFindMany.mockResolvedValue([
      {
        id: 'shared-material', status: 'PUBLISHED', visibility: 'INSTITUTION', institutionId: 'institution-a', deletedAt: null,
        files: [{ objectKey: 'materials/shared', multipartUploadId: null, uploadState: 'COMPLETED' }],
      },
      {
        id: 'private-material', status: 'PUBLISHED', visibility: 'PRIVATE', institutionId: 'institution-a', deletedAt: null,
        files: [{ objectKey: 'materials/private', multipartUploadId: null, uploadState: 'COMPLETED' }],
      },
      {
        id: 'pending-material', status: 'PENDING_REVIEW', visibility: 'COURSE', institutionId: 'institution-a', deletedAt: null,
        files: [{ objectKey: 'materials/pending', multipartUploadId: 'multipart-id', uploadState: 'INITIATED' }],
      },
    ]);

    const response = await POST(new Request('https://example.test/api/webhooks/clerk', { method: 'POST', body: '{}' }));

    expect(response?.status).toBe(200);
    expect(mocks.deletePrivateObject).toHaveBeenCalledWith('materials/private');
    expect(mocks.abortPrivateMultipartUpload).toHaveBeenCalledWith('materials/pending', 'multipart-id');
    expect(mocks.releaseMaterialStorage).toHaveBeenCalledTimes(2);
    const anonymizedClerkId = mocks.tx.user.updateMany.mock.calls[0][0].data.clerkId;
    expect(mocks.tx.material.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['shared-material'] }, uploaderId: anonymizedClerkId },
      data: { uploaderId: null },
    });
    expect(mocks.tx.material.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ['private-material', 'pending-material'] }, uploaderId: anonymizedClerkId },
    });
    expect(mocks.tx.materialReport.deleteMany).toHaveBeenCalledWith({ where: { reporterId: anonymizedClerkId } });
    expect(mocks.tx.materialReport.updateMany).toHaveBeenCalledWith({ where: { reviewerId: anonymizedClerkId }, data: { reviewerId: null } });
    expect(mocks.tx.materialBookmark.deleteMany).toHaveBeenCalledWith({ where: { userId: anonymizedClerkId } });
    expect(mocks.tx.materialProgress.deleteMany).toHaveBeenCalledWith({ where: { userId: anonymizedClerkId } });
    expect(mocks.tx.materialSelectedStudent.deleteMany).toHaveBeenCalledWith({ where: { studentId: anonymizedClerkId } });
  });

  it('returns a retryable response and does not mutate the database when Cloudinary cleanup fails', async () => {
    mocks.cloudinaryDestroy.mockResolvedValueOnce({ result: 'error' });

    const response = await POST(new Request('https://example.test/api/webhooks/clerk', {
      method: 'POST',
      body: '{}',
    }));

    expect(response?.status).toBe(500);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('treats a duplicate event for an already-missing user as successful', async () => {
    mocks.userFindUnique.mockResolvedValueOnce(null);

    const response = await POST(new Request('https://example.test/api/webhooks/clerk', {
      method: 'POST',
      body: '{}',
    }));

    expect(response?.status).toBe(200);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('treats a concurrent duplicate as successful without repeating database cleanup', async () => {
    mocks.tx.user.updateMany.mockResolvedValueOnce({ count: 0 });

    const response = await POST(new Request('https://example.test/api/webhooks/clerk', {
      method: 'POST',
      body: '{}',
    }));

    expect(response?.status).toBe(200);
    expect(mocks.tx.chatConversation.deleteMany).not.toHaveBeenCalled();
    expect(mocks.tx.enrollment.deleteMany).not.toHaveBeenCalled();
  });
});