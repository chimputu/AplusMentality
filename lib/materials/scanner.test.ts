import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  materialFileFindUnique: vi.fn(),
  materialFileUpdateMany: vi.fn(),
  prismaTransaction: vi.fn(),
  transaction: {
    material: { findUnique: vi.fn(), updateMany: vi.fn() },
    tutor: { findFirst: vi.fn() },
    securityAuditEvent: { createMany: vi.fn() },
  },
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    materialFile: { findUnique: mocks.materialFileFindUnique, updateMany: mocks.materialFileUpdateMany },
    $transaction: mocks.prismaTransaction,
  },
}));

import { applyMaterialScanResult, isMaterialScannerConfigured, verifyMaterialScanSignature } from './scanner';

describe('material scanner callbacks', () => {
  afterEach(() => vi.unstubAllEnvs());

  beforeEach(() => {
    vi.stubEnv('MATERIAL_SCAN_PROVIDER', 'verified-free-provider');
    mocks.materialFileFindUnique.mockReset();
    mocks.materialFileUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.transaction.material.findUnique.mockReset().mockResolvedValue({
      id: 'material-id',
      status: 'PENDING_REVIEW',
      visibility: 'COURSE',
      institutionId: 'institution-a',
      courseId: 'course-a',
      uploaderId: 'clerk-student',
      files: [{ fileState: 'CLEAN', uploadState: 'COMPLETED' }],
      uploader: { id: 'database-student', clerkId: 'clerk-student', role: 'STUDENT', institutionId: 'institution-a', isVerifiedTutor: false, tutorProfile: null },
      course: { createdBy: 'clerk-lecturer', programme: { institutionId: 'institution-a' } },
    });
    mocks.transaction.material.updateMany.mockReset().mockResolvedValue({ count: 0 });
    mocks.transaction.tutor.findFirst.mockReset().mockResolvedValue(null);
    mocks.transaction.securityAuditEvent.createMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.prismaTransaction.mockReset().mockImplementation((callback) => callback(mocks.transaction));
  });

  it('requires an explicit ready signal, provider, and webhook secret', () => {
    vi.stubEnv('MATERIAL_SCAN_PROVIDER', 'verified-free-provider');
    vi.stubEnv('MATERIAL_SCAN_WEBHOOK_SECRET', '');
    vi.stubEnv('MATERIAL_SCAN_PIPELINE_READY', '');
    expect(isMaterialScannerConfigured()).toBe(false);

    vi.stubEnv('MATERIAL_SCAN_PIPELINE_READY', 'true');
    expect(isMaterialScannerConfigured()).toBe(false);

    vi.stubEnv('MATERIAL_SCAN_WEBHOOK_SECRET', 'scanner-secret');
    expect(isMaterialScannerConfigured()).toBe(true);

    vi.stubEnv('MATERIAL_SCAN_PROVIDER', '');
    expect(isMaterialScannerConfigured()).toBe(false);
  });

  it('verifies a timestamped HMAC signature and rejects stale or modified payloads', () => {
    const body = '{"objectKey":"key","resultId":"result","verdict":"CLEAN"}';
    const timestamp = '1800000000';
    const secret = 'scanner-secret-for-test';
    const signature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');

    expect(verifyMaterialScanSignature(body, timestamp, signature, secret, 1800000000)).toBe(true);
    expect(verifyMaterialScanSignature(`${body} `, timestamp, signature, secret, 1800000000)).toBe(false);
    expect(verifyMaterialScanSignature(body, timestamp, signature, secret, 1800001000)).toBe(false);
  });

  it('marks completed quarantined uploads clean and accepts an idempotent replay', async () => {
    mocks.materialFileFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'file-id', fileState: 'QUARANTINED', uploadState: 'COMPLETED', material: { id: 'material-id' } });

    const result = await applyMaterialScanResult({ objectKey: 'key', resultId: 'result-id', verdict: 'CLEAN' });
    expect(result).toEqual({ duplicate: false });
    expect(mocks.materialFileUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ fileState: 'CLEAN', scanResultId: 'result-id' }),
    }));
    expect(mocks.transaction.material.updateMany).not.toHaveBeenCalled();

    mocks.materialFileFindUnique.mockResolvedValueOnce({
      id: 'file-id',
      objectKey: 'key',
      fileState: 'CLEAN',
      material: { id: 'material-id' },
    });
    await expect(applyMaterialScanResult({ objectKey: 'key', resultId: 'result-id', verdict: 'CLEAN' }))
      .resolves.toEqual({ duplicate: true });
    expect(mocks.materialFileUpdateMany).toHaveBeenCalledOnce();
  });

  it('auto-publishes a lecturer upload only when the lecturer still owns the course', async () => {
    mocks.materialFileFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'file-id', fileState: 'QUARANTINED', uploadState: 'COMPLETED', material: { id: 'material-id' } });
    mocks.transaction.material.findUnique.mockResolvedValue({
      id: 'material-id',
      status: 'PENDING_REVIEW',
      visibility: 'COURSE',
      institutionId: 'institution-a',
      courseId: 'course-a',
      uploaderId: 'clerk-lecturer',
      files: [{ fileState: 'CLEAN', uploadState: 'COMPLETED' }],
      uploader: { id: 'database-lecturer', clerkId: 'clerk-lecturer', role: 'LECTURER', institutionId: 'institution-a', isVerifiedTutor: false, tutorProfile: null },
      course: { createdBy: 'clerk-lecturer', programme: { institutionId: 'institution-a' } },
    });
    mocks.transaction.material.updateMany.mockResolvedValue({ count: 1 });

    await expect(applyMaterialScanResult({ objectKey: 'key', resultId: 'lecturer-result', verdict: 'CLEAN' }))
      .resolves.toEqual({ duplicate: false });

    expect(mocks.transaction.material.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'material-id', uploaderId: 'clerk-lecturer', status: 'PENDING_REVIEW' }),
      data: expect.objectContaining({ status: 'PUBLISHED' }),
    }));
  });

  it('auto-publishes a tutor upload only after rechecking verification, institution, and course assignment', async () => {
    mocks.materialFileFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'file-id', fileState: 'QUARANTINED', uploadState: 'COMPLETED', material: { id: 'material-id' } });
    mocks.transaction.material.findUnique.mockResolvedValue({
      id: 'material-id',
      status: 'PENDING_REVIEW',
      visibility: 'COURSE',
      institutionId: 'institution-a',
      courseId: 'course-a',
      uploaderId: 'clerk-tutor',
      files: [{ fileState: 'CLEAN', uploadState: 'COMPLETED' }],
      uploader: { id: 'database-tutor', clerkId: 'clerk-tutor', role: 'TUTOR', institutionId: 'institution-a', isVerifiedTutor: true, tutorProfile: { institutionId: 'institution-a', isActive: true, isVerified: true } },
      course: { createdBy: 'clerk-lecturer', programme: { institutionId: 'institution-a' } },
    });
    mocks.transaction.tutor.findFirst.mockResolvedValue({ id: 'tutor-id' });
    mocks.transaction.material.updateMany.mockResolvedValue({ count: 1 });

    await applyMaterialScanResult({ objectKey: 'key', resultId: 'tutor-result', verdict: 'CLEAN' });

    expect(mocks.transaction.tutor.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ userId: 'database-tutor', institutionId: 'institution-a', isActive: true, isVerified: true }),
    }));
    expect(mocks.transaction.material.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: 'PUBLISHED' }),
    }));
  });

  it('rejects results for files not confirmed complete', async () => {
    mocks.materialFileFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'file-id', fileState: 'QUARANTINED', uploadState: 'INITIATED', material: { id: 'material-id' } });

    await expect(applyMaterialScanResult({ objectKey: 'key', resultId: 'result-id', verdict: 'CLEAN' }))
      .rejects.toThrow('Material file is not awaiting a scan result.');
    expect(mocks.materialFileUpdateMany).not.toHaveBeenCalled();
  });
});