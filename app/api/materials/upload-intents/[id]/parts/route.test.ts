import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  materialFileFindUnique: vi.fn(),
  partLimiter: vi.fn(),
  createPrivatePartUrl: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: { materialFile: { findUnique: mocks.materialFileFindUnique } },
}));
vi.mock('@/lib/rate-limit', () => ({ createRateLimit: () => mocks.partLimiter }));
vi.mock('@/lib/materials/storage', () => ({
  createPrivatePartUrl: mocks.createPrivatePartUrl,
  expectedUploadPartCount: () => 1,
  expectedUploadPartSize: () => 1024,
}));

import { POST } from './route';

describe('POST /api/materials/upload-intents/[id]/parts', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({ userId: 'clerk-student-a', user: { clerkId: 'clerk-student-a' } });
    mocks.materialFileFindUnique.mockReset().mockResolvedValue({
      objectKey: 'quarantine/object',
      multipartUploadId: 'multipart-id',
      sizeBytes: BigInt(1024),
      uploadState: 'INITIATED',
      fileState: 'QUARANTINED',
      expiresAt: new Date(Date.now() + 60_000),
      createdById: 'clerk-student-b',
      material: { uploaderId: 'clerk-student-b' },
    });
    mocks.partLimiter.mockReset().mockResolvedValue({ allowed: true });
    mocks.createPrivatePartUrl.mockReset();
  });

  it('does not disclose or sign another student’s upload part', async () => {
    const request = new NextRequest('http://localhost/api/materials/upload-intents/file-id/parts', {
      method: 'POST',
      body: JSON.stringify({ partNumber: 1 }),
    });

    const response = await POST(request, { params: Promise.resolve({ id: 'file-id' }) });

    expect(response.status).toBe(404);
    expect(mocks.createPrivatePartUrl).not.toHaveBeenCalled();
  });
});