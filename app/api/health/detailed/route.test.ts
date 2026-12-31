import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockAuth = vi.fn();
const mockUserFindUnique = vi.fn();
const mockQueryRaw = vi.fn();
const mockGetRedisClient = vi.fn();

vi.mock('@clerk/nextjs/server', () => ({
  auth: () => mockAuth(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: (...args: unknown[]) => mockUserFindUnique(...args) },
    $queryRaw: (...args: unknown[]) => mockQueryRaw(...args),
  },
}));

vi.mock('@/lib/cache', () => ({
  getRedisClient: () => mockGetRedisClient(),
}));

import { GET } from './route';

const REQUIRED_TABLES = [
  'InstitutionChangeRequest',
  'Notification',
  'NotificationSeen',
  'OrganizationMembership',
  'TutorApplication',
  'User',
  'Institution',
];

describe('GET /api/health/detailed', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_live_example',
      CLERK_SECRET_KEY: 'sk_live_example',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      NEXT_PUBLIC_SITE_URL: 'https://aplus-mentality.vercel.app',
      UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'token',
    };
    mockAuth.mockResolvedValue({ userId: 'clerk_admin' });
    mockUserFindUnique.mockResolvedValue({ role: 'ADMIN' });
    mockQueryRaw
      .mockResolvedValueOnce([{ '?column?': 1 }])
      .mockResolvedValueOnce(REQUIRED_TABLES.map((table_name) => ({ table_name })));
  });

  it('returns 401 when unauthenticated', async () => {
    mockAuth.mockResolvedValue({ userId: null });
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it('returns 403 for non-admin users', async () => {
    mockUserFindUnique.mockResolvedValue({ role: 'STUDENT' });
    const res = await GET();
    expect(res.status).toBe(403);
  });

  it('reports redis ok when ping returns PONG', async () => {
    mockGetRedisClient.mockReturnValue({ ping: vi.fn().mockResolvedValue('PONG') });

    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.status).toBe('ok');
    expect(json.checks.redis).toBe('ok');
    expect(json.checks.redisDetails).toBeNull();
    expect(json.checks.environment.UPSTASH_REDIS_REST_URL).toBe('ok');
    expect(json.checks.environment.UPSTASH_REDIS_REST_TOKEN).toBe('ok');
  });

  it('reports redis missing and warning status when env vars are unset', async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    mockGetRedisClient.mockReturnValue(null);

    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.status).toBe('warning');
    expect(json.checks.redis).toBe('missing');
    expect(json.checks.redisDetails).toContain('UPSTASH_REDIS_REST_URL');
    expect(json.checks.environment.UPSTASH_REDIS_REST_URL).toBe('missing');
    expect(json.checks.environment.UPSTASH_REDIS_REST_TOKEN).toBe('missing');
  });

  it('reports redis error and warning message when ping throws', async () => {
    mockGetRedisClient.mockReturnValue({
      ping: vi.fn().mockRejectedValue(new Error('Redis timeout')),
    });

    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.status).toBe('warning');
    expect(json.checks.redis).toBe('error');
    expect(json.checks.redisDetails).toBe('Redis timeout');
    expect(json.warnings).toContain('Redis health check failed: Redis timeout');
  });
});
