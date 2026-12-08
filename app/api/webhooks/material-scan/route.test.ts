import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  applyMaterialScanResult: vi.fn(),
  isMaterialScannerConfigured: vi.fn(),
  verifyMaterialScanSignature: vi.fn(),
}));

vi.mock('@/lib/materials/scanner', () => mocks);

import { POST } from './route';

describe('POST /api/webhooks/material-scan', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('fails closed when no approved scanner integration is configured', async () => {
    vi.stubEnv('MATERIAL_SCAN_WEBHOOK_SECRET', '');
    mocks.isMaterialScannerConfigured.mockReturnValue(false);
    mocks.applyMaterialScanResult.mockReset();

    const response = await POST(new NextRequest('https://example.test/api/webhooks/material-scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ objectKey: 'materials/quarantined', resultId: 'scanner-result', verdict: 'CLEAN' }),
    }));

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'Scanner integration is disabled.' });
    expect(mocks.applyMaterialScanResult).not.toHaveBeenCalled();
  });
});