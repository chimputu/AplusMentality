import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  materialFindFirst: vi.fn(),
  transactionCallback: vi.fn(),
  transaction: {
    material: { updateMany: vi.fn() },
    securityAuditEvent: { createMany: vi.fn() },
  },
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    material: { findFirst: mocks.materialFindFirst },
    $transaction: mocks.transactionCallback,
  },
}));
vi.mock('@/lib/materials/storage', () => ({ abortPrivateMultipartUpload: vi.fn(), deletePrivateObject: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ releaseMaterialStorage: vi.fn() }));

import { moderateMaterial } from './moderation-service';

const moderator = { clerkId: 'clerk-admin', role: 'ADMIN', institutionId: 'institution-a' };

function makeMaterial(overrides: Record<string, unknown> = {}) {
  return {
    id: 'material-a',
    title: 'Private title not in audit',
    status: 'PENDING_REVIEW',
    visibility: 'INSTITUTION',
    institutionId: 'institution-a',
    courseId: null,
    externalUrl: null,
    uploaderId: 'clerk-student',
    uploader: { role: 'STUDENT' },
    selectedStudents: [],
    files: [{ id: 'file-a', objectKey: 'private-object-key', multipartUploadId: null, uploadState: 'COMPLETED', fileState: 'CLEAN' }],
    ...overrides,
  };
}

describe('moderateMaterial', () => {
  beforeEach(() => {
    mocks.materialFindFirst.mockReset().mockResolvedValue(makeMaterial());
    mocks.transaction.material.updateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.transaction.securityAuditEvent.createMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.transactionCallback.mockReset().mockImplementation((callback) => callback(mocks.transaction));
  });

  it('publishes only a clean pending upload and audits identifiers without title or filename', async () => {
    await expect(moderateMaterial(moderator, 'material-a', { action: 'APPROVE' })).resolves.toEqual({ ok: true });

    expect(mocks.transaction.material.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ status: 'PENDING_REVIEW' }),
      data: expect.objectContaining({ status: 'PUBLISHED', reviewedById: 'clerk-admin' }),
    }));
    const auditData = mocks.transaction.securityAuditEvent.createMany.mock.calls[0][0].data[0];
    expect(auditData).toEqual(expect.objectContaining({
      actorId: 'clerk-admin',
      tenantId: 'institution-a',
      action: 'material.approved',
      entityType: 'material',
      entityId: 'material-a',
    }));
    expect(JSON.stringify(auditData)).not.toContain('Private title');
    expect(JSON.stringify(auditData)).not.toContain('private-object-key');
  });

  it('does not publish an unscanned file', async () => {
    mocks.materialFindFirst.mockResolvedValue(makeMaterial({
      files: [{ id: 'file-a', objectKey: 'private-object-key', multipartUploadId: null, uploadState: 'COMPLETED', fileState: 'QUARANTINED' }],
    }));

    await expect(moderateMaterial(moderator, 'material-a', { action: 'APPROVE' })).resolves.toEqual({
      ok: false,
      status: 409,
      error: 'A clean file or supported external link is required before approval.',
    });
    expect(mocks.transaction.material.updateMany).not.toHaveBeenCalled();
  });

  it('returns the same not-found result for an item outside the moderator tenant', async () => {
    mocks.materialFindFirst.mockResolvedValue(null);
    const result = await moderateMaterial(moderator, 'material-from-other-institution', { action: 'DELETE' });
    const where = JSON.stringify(mocks.materialFindFirst.mock.calls[0][0].where);

    expect(result).toEqual({ ok: false, status: 404, error: 'Material not found.' });
    expect(where).toContain('institution-a');
    expect(where).not.toContain('institution-b');
  });

  it('prevents lecturers from moderating another lecturer or administrator upload', async () => {
    mocks.materialFindFirst.mockResolvedValue(makeMaterial({ uploader: { role: 'LECTURER' } }));
    const result = await moderateMaterial(
      { clerkId: 'clerk-lecturer', role: 'LECTURER', institutionId: 'institution-a' },
      'material-a',
      { action: 'DELETE' },
    );

    expect(result).toEqual({ ok: false, status: 404, error: 'Material not found.' });
    expect(mocks.transaction.material.updateMany).not.toHaveBeenCalled();
  });
});