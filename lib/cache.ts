// lib/cache.ts — Shared Upstash Redis singleton
import { Redis } from '@upstash/redis';

const globalForRedis = globalThis as unknown as {
  upstashRedis?: { key: string; client: Redis };
};

/**
 * Returns the shared Upstash Redis singleton when configured, or null when
 * UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are unset.
 */
export function getRedisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) {
    return null;
  }

  const cacheKey = `${url}|${token}`;
  if (globalForRedis.upstashRedis?.key === cacheKey) {
    return globalForRedis.upstashRedis.client;
  }

  const client = new Redis({ url, token });
  globalForRedis.upstashRedis = { key: cacheKey, client };
  return client;
}

/**
 * Shared Redis cache proxy that delegates to the singleton and fails fast
 * with a clear message if Redis credentials are missing.
 */
export const cache: Redis = new Proxy({} as Redis, {
  get(_target, prop, receiver) {
    const client = getRedisClient();
    if (!client) {
      throw new Error(
        'Upstash Redis is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.'
      );
    }
    const value = Reflect.get(client, prop, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
