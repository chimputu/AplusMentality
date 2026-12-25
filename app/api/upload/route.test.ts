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

  it('allows ADMIN to upload images to the banners folder', async () => {
    mocks.userFindUnique.mockResolvedValue({
      id: 'admin-1',
      clerkId: 'clerk-user-a',
      role: 'ADMIN',
    });
    mocks.uploadStream.mockImplementation((_opts, cb) => ({
      end: vi.fn(() => cb(null, { secure_url: 'https://res.cloudinary.com/example/banner.png', public_id: 'aplus/banners/banner', bytes: 16, format: 'png' })),
    }));

    const response = await POST(makeUpload('banners', 'image/png', 'banner.png'));

    expect(response.status).toBe(200);
    expect(mocks.uploadStream).toHaveBeenCalledOnce();
  });

  it('rejects non-admin and non-image uploads to the banners folder', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'student-1', clerkId: 'clerk-user-a', role: 'STUDENT' });
    const studentRes = await POST(makeUpload('banners', 'image/png', 'banner.png'));
    expect(studentRes.status).toBe(403);

    mocks.userFindUnique.mockResolvedValue({ id: 'admin-1', clerkId: 'clerk-user-a', role: 'ADMIN' });
    const pdfRes = await POST(makeUpload('banners', 'application/pdf', 'banner.pdf'));
    expect(pdfRes.status).toBe(400);
    expect(mocks.uploadStream).not.toHaveBeenCalled();
  });

  it('accepts .pptx and .docx Office uploads as raw Cloudinary assets', async () => {
    let capturedOpts: Record<string, unknown> = {};
    mocks.uploadStream.mockImplementation((opts, cb) => {
      capturedOpts = opts;
      return {
        end: vi.fn(() => cb(null, { secure_url: 'https://res.cloudinary.com/example/raw/deck.pptx', public_id: 'aplus/lecture-slides/deck', bytes: 16, format: 'pptx' })),
      };
    });

    const pptxRes = await POST(
      makeUpload(
        'lecture-slides',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'week-1.pptx',
      ),
    );
    expect(pptxRes.status).toBe(200);
    expect(capturedOpts.resource_type).toBe('raw');

    const docxRes = await POST(
      makeUpload(
        'past-papers',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'midterm.docx',
      ),
    );
    expect(docxRes.status).toBe(200);
    expect(capturedOpts.resource_type).toBe('raw');
  });
});
