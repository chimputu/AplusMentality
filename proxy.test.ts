import { describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.mock('@clerk/nextjs/server', () => ({
  clerkMiddleware: (handler: unknown) => handler,
  createRouteMatcher: (patterns: string[]) => (request: NextRequest) => patterns.some((pattern) => {
    const prefix = pattern.replace(/\(\.\*\)$/, '');
    return prefix === '/'
      ? request.nextUrl.pathname === '/'
      : request.nextUrl.pathname === prefix || request.nextUrl.pathname.startsWith(`${prefix}/`);
  }),
}));

import { proxy } from './proxy';

const runProxy = proxy as unknown as (
  auth: () => Promise<{ userId: string | null; orgId: string | null; redirectToSignIn: () => NextResponse }>,
  request: NextRequest,
) => Promise<NextResponse>;

describe('proxy authorization bypass protection', () => {
  it('does not let a client-supplied internal marker bypass protected-route authentication', async () => {
    const request = new NextRequest('http://localhost/student', {
      headers: { 'x-middleware-internal': 'true' },
    });
    const auth = vi.fn().mockResolvedValue({
      userId: null,
      orgId: null,
      redirectToSignIn: () => NextResponse.redirect(new URL('/sign-in', request.url)),
    });

    const response = await runProxy(auth, request);

    expect(auth).toHaveBeenCalledOnce();
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/sign-in');
  });

  it('allows the public subscription route through the proxy to its rate-limited handler', async () => {
    const request = new NextRequest('http://localhost/api/subscribe');
    const auth = vi.fn();

    const response = await runProxy(auth, request);

    expect(response.status).toBe(200);
    expect(auth).not.toHaveBeenCalled();
  });
});