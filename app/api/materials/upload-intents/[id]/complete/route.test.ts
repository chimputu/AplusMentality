import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getAuthUser: vi.fn(),
  materialFileFindUnique: vi.fn(),
  scannerConfigured: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ getAuthUser: mocks.getAuthUser }));
vi.mock('@/lib/prisma', () => ({
  prisma: { materialFile: { findUnique: mocks.materialFileFindUnique } },
}));
vi.mock('@/lib/materials/scanner', () => ({ isMaterialScannerConfigured: mocks.scannerConfigured }));

import { POST } from './route';

describe('POST /api/materials/upload-intents/[id]/complete', () => {
  beforeEach(() => {
    mocks.getAuthUser.mockReset().mockResolvedValue({ userId: 'clerk-student-a', user: { clerkId: 'clerk-student-a' } });
    mocks.materialFileFindUnique.mockReset();
    mocks.scannerConfigured.mockReset().mockReturnValue(false);
  });

  it('does not finalize an upload when the scanner pipeline is not ready', async () => {
    const response = await POST(new NextRequest('http://localhost/api/materials/upload-intents/file-id/complete', {
      method: 'POST',
      body: 'invalid-json',
    }), { params: Promise.resolve({ id: 'file-id' }) });

    expect(response.status).toBe(503);
    expect(mocks.materialFileFindUnique).not.toHaveBeenCalled();
  });
});