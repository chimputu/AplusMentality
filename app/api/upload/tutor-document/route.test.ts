import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  rateLimit: vi.fn(),
  uploadStream: vi.fn(),
  uploadOptions: {} as Record<string, unknown>,
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/cloudinary', () => ({
  default: { uploader: { upload_stream: mocks.uploadStream } },
}));
vi.mock('@/lib/rate-limit', () => ({ createRateLimit: () => mocks.rateLimit }));

import { POST } from './route';

const PNG_HEADER = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]).buffer;

function makeUpload(
  documentType?: string,
  fileType = 'image/png',
  fileName = 'nrc-front.png',
  bytes: ArrayBuffer = PNG_HEADER,
) {
  const file = {
    name: fileName,
    type: fileType,
    size: bytes.byteLength,
    arrayBuffer: vi.fn().mockResolvedValue(bytes),
  } as unknown as File;
  const fields = new Map<string, FormDataEntryValue>([['file', file]]);
  if (documentType) fields.set('documentType', documentType);
  return {
    formData: vi.fn().mockResolvedValue({ get: (name: string) => fields.get(name) ?? null }),
  } as unknown as NextRequest;
}

describe('private tutor document uploads', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({
      user: { id: 'user-a', clerkId: 'clerk-user-a' },
    });
    mocks.rateLimit.mockReset().mockResolvedValue({ allowed: true });
    mocks.uploadOptions = {};
    mocks.uploadStream.mockReset().mockImplementation((options, callback) => {
      mocks.uploadOptions = options;
      return {
        end: vi.fn(() => callback(null, {
          secure_url: 'https://res.cloudinary.com/example/image/authenticated/document.png',
          public_id: 'tutor-applications/user-a/identity/nrc-front/document',
          format: 'png',
        })),
      };
    });
  });

  it('uploads documents as authenticated assets into the server-selected owner folder', async () => {
    const response = await POST(makeUpload('nrc-front'));

    expect(response.status, await response.clone().text()).toBe(200);
    expect(mocks.uploadOptions).toMatchObject({
      type: 'authenticated',
      resource_type: 'image',
      public_id: expect.stringMatching(/^tutor-applications\/user-a\/identity\/nrc-front\/[0-9a-f-]+-png$/),
    });
    const body = await response.json();
    expect(body).toEqual({
      publicId: 'tutor-applications/user-a/identity/nrc-front/document',
      format: 'png',
    });
    expect(body).not.toHaveProperty('url');
  });

  it('uploads application profile photos as private authenticated assets', async () => {
    const response = await POST(makeUpload('profile-photo', 'image/png', 'profile.png'));

    expect(response.status, await response.clone().text()).toBe(200);
    expect(mocks.uploadOptions).toMatchObject({
      type: 'authenticated',
      resource_type: 'image',
      public_id: expect.stringMatching(/^tutor-applications\/user-a\/identity\/profile-photo\//),
    });
  });

  it('rejects profile photos that are not images', async () => {
    const response = await POST(makeUpload('profile-photo', 'application/pdf', 'profile.pdf'));

    expect(response.status).toBe(400);
    expect(mocks.uploadStream).not.toHaveBeenCalled();
  });

  it('rejects unknown document purposes instead of accepting client folders', async () => {
    const response = await POST(makeUpload('not-a-document-type'));

    expect(response.status).toBe(400);
    expect(mocks.uploadStream).not.toHaveBeenCalled();
  });

  it('rejects NRC PDFs', async () => {
    const response = await POST(makeUpload('nrc-front', 'application/pdf', 'nrc.pdf'));

    expect(response.status).toBe(400);
    expect(mocks.uploadStream).not.toHaveBeenCalled();
  });

  it('rejects files whose magic bytes do not match declared MIME type (M6)', async () => {
    const response = await POST(makeUpload('nrc-front', 'image/png', 'fake.png', new ArrayBuffer(16)));

    expect(response.status).toBe(400);
    expect(mocks.uploadStream).not.toHaveBeenCalled();
  });
});