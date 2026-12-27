import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  findManyAttempts: vi.fn(),
  findFirstEnrollment: vi.fn(),
  finalizeSavedAttempt: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    assessmentAttempt: { findMany: mocks.findManyAttempts },
    enrollment: { findFirst: mocks.findFirstEnrollment },
  },
}));
vi.mock('@/lib/actions/attempts', () => ({
  finalizeSavedAttempt: mocks.finalizeSavedAttempt,
}));

import { GET } from './route';

describe('GET /api/cron/finalize-expired-attempts', () => {
  beforeEach(() => {
    process.env.CRON_SECRET = 'test-cron-secret';
    mocks.findManyAttempts.mockReset();
    mocks.findFirstEnrollment.mockReset().mockResolvedValue({ status: 'ACTIVE' });
    mocks.finalizeSavedAttempt.mockReset().mockResolvedValue({});
  });

  it('returns 401 when Authorization header does not match CRON_SECRET', async () => {
    const req = new NextRequest('http://localhost/api/cron/finalize-expired-attempts');
    const res = await GET(req);
    expect(res.status).toBe(401);
    expect(mocks.findManyAttempts).not.toHaveBeenCalled();
  });

  it('finalises only attempts expired past the 60s grace window', async () => {
    const now = Date.now();
    mocks.findManyAttempts.mockResolvedValueOnce([
      {
        id: 'expired-attempt',
        userId: 'clerk-1',
        startedAt: new Date(now - 45 * 60_000),
        assessment: {
          courseId: 'c1',
          openAt: null,
          closeAt: null,
          dueDate: null,
          timeLimit: 30, // expired 15m ago
          retakeWindows: [],
        },
      },
      {
        id: 'active-attempt',
        userId: 'clerk-2',
        startedAt: new Date(now - 10 * 60_000),
        assessment: {
          courseId: 'c1',
          openAt: null,
          closeAt: null,
          dueDate: null,
          timeLimit: 30, // 20m remaining
          retakeWindows: [],
        },
      },
    ]);

    const req = new NextRequest('http://localhost/api/cron/finalize-expired-attempts', {
      headers: { Authorization: 'Bearer test-cron-secret' },
    });
    const res = await GET(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.scanned).toBe(2);
    expect(body.finalized).toBe(1);
    expect(body.skipped).toBe(1);
    expect(mocks.finalizeSavedAttempt).toHaveBeenCalledTimes(1);
    expect(mocks.finalizeSavedAttempt).toHaveBeenCalledWith(
      'expired-attempt',
      'clerk-1',
      expect.any(Date),
    );
  });
});
