import { afterEach, describe, expect, it, vi } from 'vitest';
import { getMaterialsE2EServerEnvironment } from './environment';

describe('materials E2E server environment', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses only an unreachable loopback database and disables external service credentials', () => {
    const environment = getMaterialsE2EServerEnvironment();
    const databaseUrl = new URL(environment.DATABASE_URL);

    expect(databaseUrl.hostname).toBe('127.0.0.1');
    expect(databaseUrl.port).toBe('1');
    expect(databaseUrl.pathname).toBe('/materials_e2e');
    expect(environment.DIRECT_URL).toBe(environment.DATABASE_URL);
    expect(environment.NODE_OPTIONS).toBe('--dns-result-order=ipv4first');
    expect(environment.MATERIALS_E2E).toBe('1');
    expect(environment.SENTRY_DSN).toBe('');
    expect(environment.UPSTASH_REDIS_REST_URL).toBe('');
    expect(environment.R2_ACCESS_KEY_ID).toBe('');
    expect(environment.MATERIAL_SCAN_WEBHOOK_SECRET).toBe('');
    expect(environment.CLERK_TELEMETRY_DISABLED).toBe('1');
  });
});