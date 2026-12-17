import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  rateLimit: vi.fn(),
  userFindUnique: vi.fn(),
  redis: { incrby: vi.fn(), expire: vi.fn() },
  getRedisClient: vi.fn(),
  uploadStream: vi.fn(),
}));

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }));
vi.mock('@/lib/cloudinary', () => ({
  default: { uploader: { upload_stream: mocks.uploadStream } },
}));
vi.mock('@/lib/prisma', () => ({
  prisma: { user: { findUnique: mocks.userFindUnique } },
}));
vi.mock('@/lib/rate-limit', () => ({
  createRateLimit: () => mocks.rateLimit,
}));
vi.mock('@/lib/cache', () => ({ getRedisClient: mocks.getRedisClient }));
vi.mock('@/lib/security/file-signature', () => ({
  matchesFileMagicBytes: vi.fn().mockReturnValue(true),
}));

import { POST } from './route';

function makeUpload(folder: string, fileType = 'image/png', fileName = 'profile.png') {
  const file = {
    name: fileName,
    type: fileType,
    size: 16,
    arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(16)),
  } as unknown as File;
  const fields = new Map<string, FormDataEntryValue>([
    ['file', file],
    ['folder', folder],
  ]);
  return {
    formData: vi.fn().mockResolvedValue({ get: (name: string) => fields.get(name) ?? null }),
  } as unknown as NextRequest;
}

describe('POST /api/upload folder policy', () => {
  beforeEach(() => {
    mocks.auth.mockReset().mockResolvedValue({ userId: 'clerk-user-a' });
    mocks.rateLimit.mockReset().mockResolvedValue({ allowed: true });
    mocks.userFindUnique.mockReset().mockResolvedValue({
      id: 'user-a',
      clerkId: 'clerk-user-a',
      role: 'TUTOR',
    });
    mocks.getRedisClient.mockReset().mockReturnValue(null);
    mocks.uploadStream.mockReset();
  });

  it('rejects the retired public tutor-profile-photos folder', async () => {
    const response = await POST(makeUpload('tutor-profile-photos'));

    expect(response.status).toBe(400);
    expect(mocks.uploadStream).not.toHaveBeenCalled();
  });

  it('rejects arbitrary client-selected folders', async () => {
    const response = await POST(makeUpload('any-folder'));

    expect(response.status).toBe(400);
    expect(mocks.uploadStream).not.toHaveBeenCalled();
  });
});
