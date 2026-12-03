import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  rateLimit: vi.fn(),
  sendTextEmail: vi.fn(),
}));

vi.mock('@/lib/rate-limit', () => ({ createRateLimit: () => mocks.rateLimit }));
vi.mock('@/lib/email/send', () => ({ sendTextEmail: mocks.sendTextEmail }));

import { POST } from './route';

function makeRequest(body: unknown) {
  return new NextRequest('http://localhost/api/subscribe', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: {
      'Content-Type': 'application/json',
      'x-real-ip': '192.0.2.10',
    },
  });
}

describe('POST /api/subscribe abuse controls', () => {
  beforeEach(() => {
    mocks.rateLimit.mockReset().mockResolvedValue({ allowed: true });
    mocks.sendTextEmail.mockReset().mockResolvedValue({ success: true });
  });

  it('validates, throttles, and sends a normalized email without using raw PII as limiter keys', async () => {
    const response = await POST(makeRequest({ email: '  Student@Example.com  ' }));

    expect(response.status).toBe(200);
    expect(mocks.rateLimit).toHaveBeenCalledTimes(2);
    for (const [key] of mocks.rateLimit.mock.calls) {
      expect(key).toMatch(/^subscribe:(?:email|ip):[a-f0-9]{64}$/);
      expect(key).not.toContain('student@example.com');
    }
    expect(mocks.sendTextEmail).toHaveBeenCalledWith(expect.objectContaining({
      text: expect.stringContaining('student@example.com'),
    }));
  });

  it('rejects invalid addresses and additional body fields', async () => {
    const invalidEmail = await POST(makeRequest({ email: 'not-an-email' }));
    const unexpectedFields = await POST(makeRequest({ email: 'student@example.com', role: 'ADMIN' }));

    expect(invalidEmail.status).toBe(400);
    expect(unexpectedFields.status).toBe(400);
    expect(mocks.sendTextEmail).not.toHaveBeenCalled();
  });

  it('returns 429 before sending when either rate limit is exhausted', async () => {
    mocks.rateLimit.mockResolvedValue({ allowed: false });

    const response = await POST(makeRequest({ email: 'student@example.com' }));

    expect(response.status).toBe(429);
    expect(mocks.sendTextEmail).not.toHaveBeenCalled();
  });
});