import { describe, expect, it, vi } from 'vitest';
import { canReserveDailyQuota } from '@/lib/rate-limit';
import { getMaterialDailyQuota, getMaterialStorageHeadroom, MaterialStorageUnavailableError } from './quota';

describe('material upload quotas', () => {
  it('enforces byte and file-count limits before a reservation', () => {
    const limits = { maxBytes: 100, maxFiles: 2 };
    expect(canReserveDailyQuota(50, 1, 50, limits)).toBe(true);
    expect(canReserveDailyQuota(50, 1, 51, limits)).toBe(false);
    expect(canReserveDailyQuota(10, 2, 1, limits)).toBe(false);
  });

  it('uses conservative role caps', () => {
    expect(getMaterialDailyQuota('STUDENT').maxFileBytes).toBe(25 * 1024 * 1024);
    expect(getMaterialDailyQuota('TUTOR').maxDailyBytes).toBe(250 * 1024 * 1024);
    expect(getMaterialDailyQuota('SUPER_ADMIN').maxDailyBytes).toBe(2 * 1024 * 1024 * 1024);
  });

  it('fails closed when the global free-tier headroom is unknown', () => {
    vi.stubEnv('MATERIALS_UPLOADS_ENABLED', 'true');
    vi.stubEnv('MATERIALS_R2_HEADROOM_BYTES', 'unknown');
    expect(() => getMaterialStorageHeadroom()).toThrow(MaterialStorageUnavailableError);
    vi.unstubAllEnvs();
  });
});