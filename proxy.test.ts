import { afterEach, describe, expect, it, vi } from 'vitest';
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

import { config, proxy } from './proxy';

const runProxy = proxy as unknown as (
  auth: () => Promise<{ userId: string | null; orgId: string | null; redirectToSignIn: () => NextResponse }>,
  request: NextRequest,
) => Promise<NextResponse>;

describe('proxy authorization bypass protection', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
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
    expect(response.headers.get('Content-Security-Policy-Report-Only')).toBeNull();
  });

  it('allows public library/detail pages but still protects contribution and personal-upload pages', async () => {
    for (const [pathname, method] of [
      ['/materials', 'GET'],
      ['/materials/material-id', 'GET'],
      ['/api/materials', 'GET'],
      ['/api/materials/material-id', 'GET'],
    ]) {
      const request = new NextRequest(`http://localhost${pathname}`, { method });
      const auth = vi.fn();

      const response = await runProxy(auth, request);

      expect(response.status).toBe(200);
      expect(auth).not.toHaveBeenCalled();
    }

    for (const [pathname, method] of [
      ['/materials/contribute', 'GET'],
      ['/materials/my-uploads', 'GET'],
      ['/api/materials', 'POST'],
      ['/api/materials/moderation', 'GET'],
      ['/api/materials/upload-intents', 'POST'],
    ]) {
      const request = new NextRequest(`http://localhost${pathname}`, { method });
      const auth = vi.fn().mockResolvedValue({
        userId: null,
        orgId: null,
        redirectToSignIn: () => NextResponse.redirect(new URL('/sign-in', request.url)),
      });

      const response = await runProxy(auth, request);

      expect(response.status).toBe(307);
      expect(auth).toHaveBeenCalledOnce();
    }
  });

  it('passes a fresh nonce and report-only script policy to rendered public pages', async () => {
    const request = new NextRequest('http://localhost/sign-in');
    const auth = vi.fn();

    const response = await runProxy(auth, request);
    const reportOnlyPolicy = response.headers.get('Content-Security-Policy-Report-Only');
    const nonce = response.headers.get('x-middleware-request-x-nonce');

    expect(response.status).toBe(200);
    expect(auth).not.toHaveBeenCalled();
    expect(reportOnlyPolicy).toContain(`'nonce-${nonce}'`);
    expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(reportOnlyPolicy);
    expect(reportOnlyPolicy?.match(/script-src[^;]*/)?.[0]).not.toContain('unsafe-inline');
    expect(reportOnlyPolicy?.match(/script-src[^;]*/)?.[0]).not.toContain('unsafe-eval');
    expect(config.matcher[1]).not.toContain('|sign-in');
    expect(config.matcher[1]).not.toContain('|sign-up');
    expect(config.matcher[1]).not.toContain('|onboarding');
  });

  it('generates different nonces for consecutive page requests', async () => {
    const auth = vi.fn();
    const first = await runProxy(auth, new NextRequest('http://localhost/about'));
    const second = await runProxy(auth, new NextRequest('http://localhost/about'));

    expect(first.headers.get('Content-Security-Policy-Report-Only'))
      .not.toBe(second.headers.get('Content-Security-Policy-Report-Only'));
  });

  it('adds nonce CSP when allowing an onboarded user without an active organization', async () => {
    const request = new NextRequest('http://localhost/student');
    const auth = vi.fn().mockResolvedValue({ userId: 'clerk-student-id', orgId: null });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ onboarded: true }), { status: 200 })
    ));

    const response = await runProxy(auth, request);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Security-Policy-Report-Only')).toContain("'nonce-");
  });
});