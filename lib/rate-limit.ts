/** Rate limit result returned by the limiter function */
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetIn: number;
}

// ---------------------------------------------------------------------------
// Redis-backed rate limiter (multi-instance safe)
// ---------------------------------------------------------------------------

let redisClient: { incr: (key: string) => Promise<number>; expire: (key: string, ttl: number) => Promise<number> } | null = null;

try {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    // Dynamic import to avoid crashing at module load if the package is missing
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Redis } = require('@upstash/redis');
    redisClient = new Redis({ url, token });
  }
} catch {
  // Keep the backend unavailable; production requests must fail closed.
  redisClient = null;
}

function createRedisRateLimit({
  maxRequests = 10,
  windowMs = 60000,
  prefix = 'rl',
}: {
  maxRequests?: number;
  windowMs?: number;
  prefix?: string;
}) {
  return async function redisRateLimit(identifier: string): Promise<RateLimitResult> {
    if (!redisClient) {
      throw new Error('Redis-backed rate limiting is required in production');
    }

    const key = `${prefix}:${identifier}`;
    const count = await redisClient.incr(key);

    // Set TTL on first request in this window
    if (count === 1) {
      const ttlSec = Math.ceil(windowMs / 1000);
      await redisClient.expire(key, ttlSec);
    }

    const now = Date.now();
    const resetIn = windowMs - (now % windowMs);

    if (count > maxRequests) {
      return { allowed: false, remaining: 0, resetIn };
    }

    return { allowed: true, remaining: maxRequests - count, resetIn };
  };
}

// ---------------------------------------------------------------------------
// In-memory fallback (development/test only; single-instance)
// ---------------------------------------------------------------------------

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimits = new Map<string, RateLimitEntry>();

function inMemoryRateLimitFn(
  identifier: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const entry = rateLimits.get(identifier);

  if (!entry || now > entry.resetTime) {
    rateLimits.set(identifier, { count: 1, resetTime: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, resetIn: windowMs };
  }

  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetIn: entry.resetTime - now };
  }

  entry.count += 1;
  return { allowed: true, remaining: maxRequests - entry.count, resetIn: entry.resetTime - now };
}

// ---------------------------------------------------------------------------
// Public API — production requires Redis; in-memory is limited to local/test use.
// ---------------------------------------------------------------------------

export function createRateLimit({
  maxRequests = 10,
  windowMs = 60000, // 1 minute
  prefix = 'rl',
}: {
  maxRequests?: number;
  windowMs?: number;
  prefix?: string;
} = {}) {
  if (redisClient) {
    return createRedisRateLimit({ maxRequests, windowMs, prefix });
  }

  return function rateLimit(identifier: string): RateLimitResult {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Redis-backed rate limiting is required in production');
    }

    return inMemoryRateLimitFn(identifier, maxRequests, windowMs);
  };
}

// Pre-configured rate limiters
export const changeRequestLimiter = createRateLimit({ maxRequests: 5, windowMs: 60000, prefix: 'cr' });
export const userUpdateLimiter = createRateLimit({ maxRequests: 20, windowMs: 60000, prefix: 'uu' });

export interface DailyQuotaResult {
  allowed: boolean;
  usedBytes: number;
  usedFiles: number;
  resetIn: number;
}

export function canReserveDailyQuota(
  usedBytes: number,
  usedFiles: number,
  addBytes: number,
  limits: { maxBytes: number; maxFiles: number },
): boolean {
  return Number.isSafeInteger(addBytes)
    && addBytes > 0
    && usedBytes + addBytes <= limits.maxBytes
    && usedFiles + 1 <= limits.maxFiles;
}

interface DailyQuotaRedis {
  eval: <T>(script: string, keys: string[], args: (string | number)[]) => Promise<T>;
}

let dailyQuotaRedis: DailyQuotaRedis | null = null;
try {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Redis } = require('@upstash/redis');
    dailyQuotaRedis = new Redis({ url, token }) as DailyQuotaRedis;
  }
} catch {
  dailyQuotaRedis = null;
}

const dailyQuotaScript = `
local usedBytes = tonumber(redis.call('GET', KEYS[1]) or '0')
local usedFiles = tonumber(redis.call('GET', KEYS[2]) or '0')
local addBytes = tonumber(ARGV[1])
local maxBytes = tonumber(ARGV[2])
local maxFiles = tonumber(ARGV[3])
local ttl = tonumber(ARGV[4])
if usedBytes + addBytes > maxBytes or usedFiles + 1 > maxFiles then
  return {0, usedBytes, usedFiles, ttl}
end
redis.call('INCRBY', KEYS[1], addBytes)
redis.call('INCR', KEYS[2])
if usedBytes == 0 then redis.call('EXPIRE', KEYS[1], ttl) end
if usedFiles == 0 then redis.call('EXPIRE', KEYS[2], ttl) end
return {1, usedBytes + addBytes, usedFiles + 1, ttl}
`;

const releaseDailyQuotaScript = `
local usedBytes = tonumber(redis.call('GET', KEYS[1]) or '0')
local usedFiles = tonumber(redis.call('GET', KEYS[2]) or '0')
local nextBytes = math.max(0, usedBytes - tonumber(ARGV[1]))
local nextFiles = math.max(0, usedFiles - 1)
if redis.call('EXISTS', KEYS[1]) == 1 then redis.call('SET', KEYS[1], nextBytes, 'KEEPTTL') end
if redis.call('EXISTS', KEYS[2]) == 1 then redis.call('SET', KEYS[2], nextFiles, 'KEEPTTL') end
return {nextBytes, nextFiles}
`;

const storageReservationScript = `
local usedBytes = tonumber(redis.call('GET', KEYS[1]) or '0')
local addBytes = tonumber(ARGV[1])
local maxBytes = tonumber(ARGV[2])
if redis.call('EXISTS', KEYS[2]) == 1 then return {1, usedBytes} end
if usedBytes + addBytes > maxBytes then return {0, usedBytes} end
redis.call('INCRBY', KEYS[1], addBytes)
redis.call('SET', KEYS[2], addBytes)
return {1, usedBytes + addBytes}
`;

const releaseStorageReservationScript = `
local usedBytes = tonumber(redis.call('GET', KEYS[1]) or '0')
local reservedBytes = tonumber(redis.call('GET', KEYS[2]) or '0')
if reservedBytes == 0 then return usedBytes end
local nextBytes = math.max(0, usedBytes - reservedBytes)
redis.call('SET', KEYS[1], nextBytes)
redis.call('DEL', KEYS[2])
return nextBytes
`;

const localDailyQuota = new Map<string, { bytes: number; files: number }>();
const localMaterialStorage = new Map<string, number>();
const localMaterialReservations = new Map<string, number>();

function secondsUntilUtcMidnight(now: Date): number {
  const nextMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((nextMidnight - now.getTime()) / 1000));
}

export async function reserveDailyQuota(
  identifier: string,
  addBytes: number,
  limits: { maxBytes: number; maxFiles: number },
  now = new Date(),
): Promise<DailyQuotaResult> {
  const resetIn = secondsUntilUtcMidnight(now);
  if (!canReserveDailyQuota(0, 0, addBytes, limits)) {
    return { allowed: false, usedBytes: 0, usedFiles: 0, resetIn };
  }

  const date = now.toISOString().slice(0, 10);
  if (dailyQuotaRedis) {
    const result = await dailyQuotaRedis.eval<number[]>(dailyQuotaScript, [
      `material-quota:${identifier}:${date}:bytes`,
      `material-quota:${identifier}:${date}:files`,
    ], [addBytes, limits.maxBytes, limits.maxFiles, resetIn]);
    return { allowed: result[0] === 1, usedBytes: result[1], usedFiles: result[2], resetIn: result[3] };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Redis-backed daily upload quotas are required in production');
  }

  const key = `${identifier}:${date}`;
  const usage = localDailyQuota.get(key) ?? { bytes: 0, files: 0 };
  if (!canReserveDailyQuota(usage.bytes, usage.files, addBytes, limits)) {
    return { allowed: false, usedBytes: usage.bytes, usedFiles: usage.files, resetIn };
  }

  usage.bytes += addBytes;
  usage.files += 1;
  localDailyQuota.set(key, usage);
  return { allowed: true, usedBytes: usage.bytes, usedFiles: usage.files, resetIn };
}

export async function releaseDailyQuota(identifier: string, releasedBytes: number, now = new Date()): Promise<void> {
  if (!Number.isSafeInteger(releasedBytes) || releasedBytes < 1) return;
  const date = now.toISOString().slice(0, 10);
  if (dailyQuotaRedis) {
    await dailyQuotaRedis.eval(releaseDailyQuotaScript, [
      `material-quota:${identifier}:${date}:bytes`,
      `material-quota:${identifier}:${date}:files`,
    ], [releasedBytes]);
    return;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Redis-backed daily upload quotas are required in production');
  }

  const key = `${identifier}:${date}`;
  const usage = localDailyQuota.get(key);
  if (!usage) return;
  usage.bytes = Math.max(0, usage.bytes - releasedBytes);
  usage.files = Math.max(0, usage.files - 1);
}

export async function reserveMaterialStorage(
  accountId: string,
  addBytes: number,
  headroomBytes: number,
  uploadReservationId: string,
): Promise<boolean> {
  if (!Number.isSafeInteger(addBytes) || addBytes < 1 || !Number.isSafeInteger(headroomBytes) || headroomBytes < addBytes || !uploadReservationId) {
    return false;
  }

  const headroomVersion = process.env.MATERIALS_R2_HEADROOM_VERSION ?? 'initial';
  const totalKey = `material-storage:${accountId}:${headroomVersion}:reserved-bytes`;
  const reservationKey = `material-storage:${accountId}:${headroomVersion}:reservation:${uploadReservationId}`;
  if (dailyQuotaRedis) {
    const result = await dailyQuotaRedis.eval<number[]>(storageReservationScript, [totalKey, reservationKey], [addBytes, headroomBytes]);
    return result[0] === 1;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Redis-backed material storage reservations are required in production');
  }

  const usedBytes = localMaterialStorage.get(totalKey) ?? 0;
  if (localMaterialReservations.has(reservationKey)) return true;
  if (usedBytes + addBytes > headroomBytes) return false;
  localMaterialStorage.set(totalKey, usedBytes + addBytes);
  localMaterialReservations.set(reservationKey, addBytes);
  return true;
}

export async function releaseMaterialStorage(accountId: string, uploadReservationId: string): Promise<void> {
  if (!uploadReservationId) return;
  const headroomVersion = process.env.MATERIALS_R2_HEADROOM_VERSION ?? 'initial';
  const totalKey = `material-storage:${accountId}:${headroomVersion}:reserved-bytes`;
  const reservationKey = `material-storage:${accountId}:${headroomVersion}:reservation:${uploadReservationId}`;
  if (dailyQuotaRedis) {
    await dailyQuotaRedis.eval(releaseStorageReservationScript, [totalKey, reservationKey], []);
    return;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Redis-backed material storage reservations are required in production');
  }

  const reservedBytes = localMaterialReservations.get(reservationKey) ?? 0;
  if (!reservedBytes) return;
  const usedBytes = localMaterialStorage.get(totalKey) ?? 0;
  localMaterialStorage.set(totalKey, Math.max(0, usedBytes - reservedBytes));
  localMaterialReservations.delete(reservationKey);
}
