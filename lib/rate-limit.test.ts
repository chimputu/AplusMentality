import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

let createRateLimit: typeof import('./rate-limit').createRateLimit;

beforeAll(async () => {
  vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
  ({ createRateLimit } = await import('./rate-limit'));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('createRateLimit', () => {
  it('uses the in-memory limiter outside production when Redis is not configured', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const limiter = createRateLimit({ maxRequests: 1, prefix: 'test-memory' });
    const key = `request-${Math.random()}`;

    expect((await limiter(key)).allowed).toBe(true);
    expect((await limiter(key)).allowed).toBe(false);
  });

  it('fails closed in production when Redis is not configured', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const limiter = createRateLimit({ maxRequests: 1, prefix: 'test-production' });

    expect(() => limiter('production-request')).toThrow(
      'Redis-backed rate limiting is required in production'
    );
  });
});