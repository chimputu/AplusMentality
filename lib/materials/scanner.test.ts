import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  materialFileFindUnique: vi.fn(),
  materialFileUpdateMany: vi.fn(),
  materialUpdateMany: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    materialFile: { findUnique: mocks.materialFileFindUnique, updateMany: mocks.materialFileUpdateMany },
    material: { updateMany: mocks.materialUpdateMany },
  },
}));

import { applyMaterialScanResult, verifyMaterialScanSignature } from './scanner';

describe('material scanner callbacks', () => {
  beforeEach(() => {
    vi.stubEnv('MATERIAL_SCAN_PROVIDER', 'verified-free-provider');
    mocks.materialFileFindUnique.mockReset();
    mocks.materialFileUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.materialUpdateMany.mockReset().mockResolvedValue({ count: 0 });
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
      .mockResolvedValueOnce({ id: 'file-id', fileState: 'QUARANTINED', uploadState: 'COMPLETED' });

    const result = await applyMaterialScanResult({ objectKey: 'key', resultId: 'result-id', verdict: 'CLEAN' });
    expect(result).toEqual({ duplicate: false });
    expect(mocks.materialFileUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ fileState: 'CLEAN', scanResultId: 'result-id' }),
    }));

    mocks.materialFileFindUnique.mockResolvedValueOnce({
      objectKey: 'key',
      fileState: 'CLEAN',
      material: { id: 'material-id' },
    });
    await expect(applyMaterialScanResult({ objectKey: 'key', resultId: 'result-id', verdict: 'CLEAN' }))
      .resolves.toEqual({ duplicate: true });
    expect(mocks.materialFileUpdateMany).toHaveBeenCalledOnce();
  });

  it('rejects results for files not confirmed complete', async () => {
    mocks.materialFileFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'file-id', fileState: 'QUARANTINED', uploadState: 'INITIATED' });

    await expect(applyMaterialScanResult({ objectKey: 'key', resultId: 'result-id', verdict: 'CLEAN' }))
      .rejects.toThrow('Material file is not awaiting a scan result.');
    expect(mocks.materialFileUpdateMany).not.toHaveBeenCalled();
  });
});