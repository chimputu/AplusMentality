import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  transaction: {
    materialCreate: vi.fn(),
    materialUpdateMany: vi.fn(),
    materialFileCreate: vi.fn(),
    selectedStudentDeleteMany: vi.fn(),
    selectedStudentCreateMany: vi.fn(),
    materialTagDeleteMany: vi.fn(),
    tagFindFirst: vi.fn(),
    tagCreate: vi.fn(),
    materialTagCreate: vi.fn(),
    auditCreateMany: vi.fn(),
  },
  materialFindFirst: vi.fn(),
  prismaTransaction: vi.fn(),
  intentLimiter: vi.fn(),
  reserveDailyQuota: vi.fn(),
  releaseDailyQuota: vi.fn(),
  reserveMaterialStorage: vi.fn(),
  releaseMaterialStorage: vi.fn(),
  authorizeMaterialUpload: vi.fn(),
  createPrivateMultipartUpload: vi.fn(),
  abortPrivateMultipartUpload: vi.fn(),
  storageHeadroom: vi.fn(),
  scannerConfigured: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    material: { findFirst: mocks.materialFindFirst },
    $transaction: mocks.prismaTransaction,
  },
}));
vi.mock('@/lib/rate-limit', () => ({
  createRateLimit: () => mocks.intentLimiter,
  reserveDailyQuota: mocks.reserveDailyQuota,
  releaseDailyQuota: mocks.releaseDailyQuota,
  reserveMaterialStorage: mocks.reserveMaterialStorage,
  releaseMaterialStorage: mocks.releaseMaterialStorage,
}));
vi.mock('@/lib/materials/permissions', () => ({ authorizeMaterialUpload: mocks.authorizeMaterialUpload }));
vi.mock('@/lib/materials/quota', () => ({
  getMaterialDailyQuota: () => ({ maxFileBytes: 25 * 1024 * 1024, maxDailyBytes: 100 * 1024 * 1024, maxDailyFiles: 4 }),
  getMaterialStorageHeadroom: mocks.storageHeadroom,
}));
vi.mock('@/lib/materials/storage', () => ({
  abortPrivateMultipartUpload: mocks.abortPrivateMultipartUpload,
  createPrivateMultipartUpload: mocks.createPrivateMultipartUpload,
}));
vi.mock('@/lib/materials/scanner', () => ({ isMaterialScannerConfigured: mocks.scannerConfigured }));

import { POST } from './route';

const body = {
  title: 'Lecture notes',
  type: 'NOTES',
  visibility: 'COURSE',
  courseId: 'course-a',
  rightsToShare: true,
  fileName: 'week-1.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1024,
};

describe('POST /api/materials/upload-intents', () => {
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(() => {
    vi.stubEnv('CLOUDFLARE_R2_ACCOUNT_ID', 'test-account');
    mocks.getAuthUser.mockReset().mockResolvedValue({
      userId: 'clerk-student-id',
      user: { id: 'database-user-id', clerkId: 'clerk-student-id', role: 'STUDENT', institutionId: 'institution-a' },
    });
    mocks.intentLimiter.mockReset().mockResolvedValue({ allowed: true });
    mocks.reserveDailyQuota.mockReset().mockResolvedValue({ allowed: true });
    mocks.releaseDailyQuota.mockReset().mockResolvedValue(undefined);
    mocks.reserveMaterialStorage.mockReset().mockResolvedValue(true);
    mocks.releaseMaterialStorage.mockReset().mockResolvedValue(undefined);
    mocks.authorizeMaterialUpload.mockReset().mockResolvedValue({ allowed: true, institutionId: 'institution-a', programmeId: 'programme-a' });
    mocks.createPrivateMultipartUpload.mockReset().mockResolvedValue('multipart-id');
    mocks.abortPrivateMultipartUpload.mockReset().mockResolvedValue(undefined);
    mocks.storageHeadroom.mockReset().mockReturnValue(10 * 1024 * 1024);
    mocks.scannerConfigured.mockReset().mockReturnValue(true);
    mocks.transaction.materialCreate.mockReset().mockResolvedValue({ id: 'material-id' });
    mocks.transaction.materialUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.transaction.materialFileCreate.mockReset().mockResolvedValue({ id: 'file-id' });
    mocks.transaction.selectedStudentDeleteMany.mockReset().mockResolvedValue({ count: 0 });
    mocks.transaction.selectedStudentCreateMany.mockReset().mockResolvedValue({ count: 0 });
    mocks.transaction.materialTagDeleteMany.mockReset().mockResolvedValue({ count: 0 });
    mocks.transaction.tagFindFirst.mockReset().mockResolvedValue(null);
    mocks.transaction.tagCreate.mockReset().mockResolvedValue({ id: 'tag-id' });
    mocks.transaction.materialTagCreate.mockReset();
    mocks.transaction.auditCreateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.prismaTransaction.mockReset().mockImplementation((callback) => callback({
      material: {
        create: mocks.transaction.materialCreate,
        updateMany: mocks.transaction.materialUpdateMany,
      },
      materialFile: { create: mocks.transaction.materialFileCreate },
      materialSelectedStudent: {
        deleteMany: mocks.transaction.selectedStudentDeleteMany,
        createMany: mocks.transaction.selectedStudentCreateMany,
      },
      materialTag: { deleteMany: mocks.transaction.materialTagDeleteMany, create: mocks.transaction.materialTagCreate },
      tag: { findFirst: mocks.transaction.tagFindFirst, create: mocks.transaction.tagCreate },
      securityAuditEvent: { createMany: mocks.transaction.auditCreateMany },
    }));
    mocks.materialFindFirst.mockReset().mockResolvedValue(null);
  });

  it('does not reserve quotas or create storage uploads when free-tier headroom is unknown', async () => {
    mocks.storageHeadroom.mockImplementation(() => { throw new Error('headroom unavailable'); });

    const response = await POST(new NextRequest('http://localhost/api/materials/upload-intents', {
      method: 'POST',
      body: JSON.stringify(body),
    }));

    expect(response.status).toBe(503);
    expect(mocks.reserveDailyQuota).not.toHaveBeenCalled();
    expect(mocks.reserveMaterialStorage).not.toHaveBeenCalled();
    expect(mocks.createPrivateMultipartUpload).not.toHaveBeenCalled();
  });

  it('does not create upload intents when the scanner pipeline is not ready', async () => {
    mocks.scannerConfigured.mockReturnValue(false);

    const response = await POST(new NextRequest('http://localhost/api/materials/upload-intents', {
      method: 'POST',
      body: JSON.stringify(body),
    }));

    expect(response.status).toBe(503);
    expect(mocks.reserveDailyQuota).not.toHaveBeenCalled();
    expect(mocks.reserveMaterialStorage).not.toHaveBeenCalled();
    expect(mocks.createPrivateMultipartUpload).not.toHaveBeenCalled();
  });

  it('creates a pending intent without returning a file URL and keeps its file quarantined', async () => {
    const response = await POST(new NextRequest('http://localhost/api/materials/upload-intents', {
      method: 'POST',
      body: JSON.stringify(body),
    }));
    const responseBody = await response.json();

    expect(response.status).toBe(201);
    expect(responseBody).toMatchObject({ materialId: 'material-id', uploadId: 'file-id', status: 'PENDING_REVIEW' });
    expect(responseBody).not.toHaveProperty('url');
    expect(mocks.transaction.materialCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: 'PENDING_REVIEW', institutionId: 'institution-a' }),
    }));
    expect(mocks.transaction.materialFileCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ uploadState: 'INITIATED', fileState: 'QUARANTINED' }),
    }));
    expect(mocks.transaction.auditCreateMany).toHaveBeenCalledOnce();
  });

  it('creates the next file version only for the owner’s matching pending material', async () => {
    mocks.materialFindFirst.mockResolvedValue({
      id: 'material-id',
      type: 'NOTES',
      visibility: 'COURSE',
      courseId: 'course-a',
      programmeId: 'programme-a',
      files: [{ version: 2 }],
    });

    const response = await POST(new NextRequest('http://localhost/api/materials/upload-intents', {
      method: 'POST',
      body: JSON.stringify({ ...body, replaceMaterialId: 'material-id' }),
    }));
    const responseBody = await response.json();

    expect(response.status).toBe(201);
    expect(responseBody).toMatchObject({ materialId: 'material-id', version: 3 });
    expect(mocks.transaction.materialCreate).not.toHaveBeenCalled();
    expect(mocks.transaction.materialUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'material-id',
        uploaderId: 'clerk-student-id',
        institutionId: 'institution-a',
        status: 'PENDING_REVIEW',
      }),
    }));
    expect(mocks.transaction.materialFileCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ materialId: 'material-id', version: 3 }),
    }));
  });
});