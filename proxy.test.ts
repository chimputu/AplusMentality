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

  it('redirects unauthenticated course card clicks to the app /sign-in page instead of Clerk Account Portal', async () => {
    const request = new NextRequest('http://localhost/explore/mu/courses/BIO111?tab=videos');
    const auth = vi.fn().mockResolvedValue({
      userId: null,
      orgId: null,
      redirectToSignIn: () => NextResponse.redirect('https://touched-hedgehog-43.accounts.dev/sign-in'),
    });

    const response = await runProxy(auth, request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'http://localhost/sign-in?redirect_url=%2Fexplore%2Fmu%2Fcourses%2FBIO111%3Ftab%3Dvideos',
    );
  });

  it('allows the public subscription route through the proxy to its rate-limited handler', async () => {
    const request = new NextRequest('http://localhost/api/subscribe');
    const auth = vi.fn();

    const response = await runProxy(auth, request);

    expect(response.status).toBe(200);
    expect(auth).not.toHaveBeenCalled();
    expect(response.headers.get('Content-Security-Policy-Report-Only')).toBeNull();
  });

  it('allows the PWA manifest through the proxy without a session', async () => {
    const request = new NextRequest('http://localhost/manifest.json');
    const auth = vi.fn();

    const response = await runProxy(auth, request);

    expect(response.status).toBe(200);
    expect(auth).not.toHaveBeenCalled();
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
    const expectedEnforcedPolicy =
      process.env.NODE_ENV === 'development'
        ? reportOnlyPolicy
        : `${reportOnlyPolicy}; upgrade-insecure-requests`;
    expect(reportOnlyPolicy).not.toContain('upgrade-insecure-requests');
    expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(expectedEnforcedPolicy);
    expect(reportOnlyPolicy?.match(/script-src[^;]*/)?.[0]).not.toContain('unsafe-inline');
    expect(reportOnlyPolicy?.match(/script-src[^;]*/)?.[0]).not.toContain('unsafe-eval');
    // CARTO basemap tiles for the /universities Leaflet map load as <img>.
    expect(reportOnlyPolicy?.match(/img-src[^;]*/)?.[0]).toContain('https://*.basemaps.cartocdn.com');
    expect(reportOnlyPolicy?.match(/media-src[^;]*/)?.[0]).toContain('data:');
    expect(reportOnlyPolicy?.match(/script-src[^;]*/)?.[0]).toContain("'sha256-OBTN3RiyCV4Bq7dFqZ5a2pAXjnCcCYeTJMO2I/LYKeo='");
    expect(reportOnlyPolicy?.match(/script-src[^;]*/)?.[0]).toContain("'sha256-6BdoC6ieNoQEulVXr54wdlnDkQbmWX5Mk6Lce/KrQfs='");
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
      new Response(
        JSON.stringify({ exists: true, role: 'STUDENT', hasInstitution: true, onboarded: true }),
        { status: 200 },
      ),
    ));

    const response = await runProxy(auth, request);

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Security-Policy-Report-Only')).toContain("'nonce-");
  });

  it('never redirects /onboarding to /student even when Clerk orgId is active (regression: ping-pong loop)', async () => {
    const onboardingReq = new NextRequest('http://localhost/onboarding');
    const auth = vi.fn().mockResolvedValue({
      userId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr',
      orgId: 'org_active_clerk_org',
    });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const onboardingRes = await runProxy(auth, onboardingReq);

    expect(onboardingRes.status).toBe(200);
    expect(onboardingRes.headers.get('location')).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('redirects unonboarded user from /student to /onboarding in one hop even when Clerk orgId is set', async () => {
    const auth = vi.fn().mockResolvedValue({
      userId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr',
      orgId: 'org_active_clerk_org',
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ exists: true, role: 'STUDENT', hasInstitution: false, onboarded: false }),
        { status: 200 },
      ),
    ));

    // Hop 1: /student -> /onboarding
    const studentRes = await runProxy(auth, new NextRequest('http://localhost/student'));
    expect(studentRes.status).toBe(307);
    expect(studentRes.headers.get('location')).toBe('http://localhost/onboarding');

    // Hop 2: /onboarding -> 200 (terminates; no bounce back to /student)
    const onboardingRes = await runProxy(auth, new NextRequest('http://localhost/onboarding'));
    expect(onboardingRes.status).toBe(200);
    expect(onboardingRes.headers.get('location')).toBeNull();
  });

  it('allows /api/cron/finalize-expired-attempts through proxy so CRON_SECRET is checked by the handler', async () => {
    const auth = vi.fn().mockResolvedValue({ userId: null, orgId: null });
    const cronRes = await runProxy(
      auth,
      new NextRequest('http://localhost/api/cron/finalize-expired-attempts'),
    );
    expect(cronRes.status).toBe(200);
    expect(cronRes.headers.get('location')).toBeNull();
  });
});