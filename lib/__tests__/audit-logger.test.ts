import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    userActivityLog: { create: mocks.create },
    user: { update: mocks.update },
  },
}));

import {
  extractRequestMeta,
  recordActivityLog,
  sanitizeActivityMetadata,
} from '../audit-logger';

describe('extractRequestMeta', () => {
  it('prefers first x-forwarded-for entry and reads vercel geo headers', () => {
    const headers = new Headers({
      'x-forwarded-for': '203.0.113.7, 70.41.3.18',
      'x-real-ip': '198.51.100.9',
      'user-agent': 'Mozilla/5.0 Chrome/120.0',
      'x-vercel-ip-city': 'Kitwe',
      'x-vercel-ip-country': 'ZM',
    });
    expect(extractRequestMeta({ headers })).toEqual({
      ipAddress: '203.0.113.7',
      userAgent: 'Mozilla/5.0 Chrome/120.0',
      location: 'Kitwe, ZM',
    });
  });

  it('falls back to x-real-ip and handles missing headers', () => {
    expect(
      extractRequestMeta(new Headers({ 'x-real-ip': '198.51.100.9' })).ipAddress,
    ).toBe('198.51.100.9');
    expect(extractRequestMeta(null)).toEqual({
      ipAddress: null,
      userAgent: null,
      location: null,
    });
  });
});

describe('sanitizeActivityMetadata', () => {
  it('strips credential-like keys recursively', () => {
    expect(
      sanitizeActivityMetadata({
        token: 'abc',
        nested: { password: 'x', keep: 1, Authorization: 'Bearer y' },
        list: [{ secret: 's', ok: true }],
      }),
    ).toEqual({ nested: { keep: 1 }, list: [{ ok: true }] });
  });
});

describe('recordActivityLog', () => {
  beforeEach(() => {
    mocks.create.mockReset().mockResolvedValue({ id: 'log-1' });
    mocks.update.mockReset().mockResolvedValue({ id: 'user-1' });
  });

  it('writes the log and increments login stats on successful AUTH_LOGIN', async () => {
    await recordActivityLog({
      userId: 'user-1',
      universityId: 'uni-a',
      userRole: 'STUDENT',
      category: 'AUTH_LOGIN',
      action: 'Signed in',
      request: new Headers({ 'x-real-ip': '203.0.113.7', 'user-agent': 'UA/1.0' }),
    });
    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        universityId: 'uni-a',
        userRole: 'STUDENT',
        category: 'AUTH_LOGIN',
        status: 'SUCCESS',
        ipAddress: '203.0.113.7',
      }),
    });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: expect.objectContaining({
        lastLoginIp: '203.0.113.7',
        loginCount: { increment: 1 },
      }),
    });
  });

  it('does not touch login stats for non-login events', async () => {
    await recordActivityLog({
      userId: 'user-1',
      userRole: 'STUDENT',
      category: 'CONTENT_UPLOAD',
      action: 'Uploaded material',
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('never throws when the DB write fails', async () => {
    mocks.create.mockRejectedValueOnce(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(
      recordActivityLog({
        userId: 'user-1',
        userRole: 'STUDENT',
        category: 'AUTH_LOGIN',
        action: 'Signed in',
      }),
    ).resolves.toBeUndefined();
  });
});
