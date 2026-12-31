import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import type { NextFetchEvent } from 'next/server';

// Public routes that don't require authentication
// SECURITY: Admin routes are NOT public — they require auth in their handlers
// SECURITY: /api/user/role and /api/users/me are NOT public — they require auth
// NOTE: /api/chat is public for the landing page — it has rate limiting and message limits
const isPublicRouteMatcher = createRouteMatcher([
  '/',
  '/about(.*)',
  '/features(.*)',
  '/pricing(.*)',
  '/search(.*)',
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/join(.*)',
  '/blog(.*)',
  '/privacy-policy(.*)',
  '/terms-of-service(.*)',
  '/refund-policy(.*)',
  '/career-guidance(.*)',
  '/mental-health(.*)',
  '/universities(.*)',
  '/for-tutors(.*)',
  '/download(.*)',
  '/offline',
  // PWA manifest must be fetchable without a session: browsers fetch it
  // for install prompts, and the Serwist precache includes it — gated
  // behind auth it 307s to sign-in and fails service-worker install.
  '/manifest.json',
  // Android Digital Asset Links verification — fetched unauthenticated by
  // Android to confirm the TWA identity; gating it behind auth breaks
  // full-screen TWA launch (same reason as manifest.json above).
  '/.well-known/assetlinks.json',
  '/api/chat(.*)',
  '/api/search',
  '/api/banners/active',
  '/api/subscribe(.*)',
  '/api/webhooks(.*)',
  // Scheduled cron endpoint — authenticated via CRON_SECRET Bearer token in handler
  '/api/cron/finalize-expired-attempts',
  // Google Forms Apps Script sync endpoints — authenticated via HMAC x-signature + fresh sentAt timestamp
  '/api/integrations/google-forms(.*)',
  '/api/health(.*)',
  '/api/institutions(.*)',
  '/api/user/role(.*)',
  '/api/users/me(.*)',
]);

const PRIVATE_MATERIAL_PAGE_PATHS = new Set(['/materials/contribute', '/materials/my-uploads']);
const PRIVATE_MATERIAL_API_SEGMENTS = new Set(['bulk', 'categories', 'moderation', 'reports', 'upload-intents']);

function isPublicRoute(request: NextRequest): boolean {
  const pathname = request.nextUrl.pathname;
  const isMaterialPage = pathname === '/materials' || /^\/materials\/[^/]+$/.test(pathname);
  const materialApiDetail = /^\/api\/materials\/([^/]+)$/.exec(pathname);
  const isPublicMaterialApiRead = request.method === 'GET' && (
    pathname === '/api/materials' ||
    (materialApiDetail !== null && !PRIVATE_MATERIAL_API_SEGMENTS.has(materialApiDetail[1]))
  );

  return isPublicRouteMatcher(request) ||
    (isMaterialPage && !PRIVATE_MATERIAL_PAGE_PATHS.has(pathname)) ||
    isPublicMaterialApiRead;
}

// Onboarding route — accessible without org, but requires auth
const isOnboardingRoute = createRouteMatcher(['/onboarding(.*)']);

// Protected dashboard routes — require auth + org
const isProtectedRoute = createRouteMatcher([
  '/admin(.*)',
  '/tutor(.*)',
  '/lecturer(.*)',
  '/student(.*)',
  '/explore(.*)',
  '/assistant(.*)',
  '/profile(.*)',
]);

// Map route prefixes to allowed app roles
// SECURITY: TUTOR and LECTURER are NOT interchangeable — each has their own dashboard
const routeRoleRequirements: Record<string, string[]> = {
  '/admin': ['ADMIN', 'SUPER_ADMIN'],
  '/tutor': ['TUTOR'],
  '/lecturer': ['LECTURER'],
  '/student': ['STUDENT'],
  // AI Assistant full-page view is available to every signed-in role.
  '/assistant': ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'],
  // Profile page is available to every signed-in role.
  '/profile': ['STUDENT', 'TUTOR', 'LECTURER', 'ADMIN', 'SUPER_ADMIN'],
};

// Map Prisma roles to default dashboard paths
const ROLE_TO_DEFAULT_DASHBOARD: Record<string, string> = {
  STUDENT: '/student',
  TUTOR: '/tutor',
  LECTURER: '/lecturer',
  ADMIN: '/admin',
  SUPER_ADMIN: '/admin',
};

function getRouteRoleRequirement(pathname: string): string[] | null {
  for (const [route, roles] of Object.entries(routeRoleRequirements)) {
    if (pathname.startsWith(route)) {
      return roles;
    }
  }
  return null;
}

function getClerkFrontendOrigin(): string | null {
  const pk = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (!pk) return null;
  const encoded = pk.replace(/^pk_(test|live)_/, '');
  try {
    const decoded = Buffer.from(encoded, 'base64').toString('utf8').replace(/\$$/, '').trim();
    if (/^[a-z0-9.-]+$/i.test(decoded) && decoded.includes('.')) {
      return `https://${decoded}`;
    }
  } catch {
    // Ignore malformed key
  }
  return null;
}

function createPageResponse(request: NextRequest): NextResponse {
  const pathname = request.nextUrl.pathname;
  const requestId = crypto.randomUUID();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);

  if (
    pathname === '/api' || pathname.startsWith('/api/') ||
    pathname === '/trpc' || pathname.startsWith('/trpc/')
  ) {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set('x-request-id', requestId);
    return response;
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const isDev = process.env.NODE_ENV === 'development';
  const clerkOrigin = getClerkFrontendOrigin();
  const clerkHosts = clerkOrigin ? `${clerkOrigin} ` : '';

  // Unified nonce CSP — shipped as Report-Only first for browser verification before enforcement.
  // Dead/server-only hosts removed (api.emailjs.com, openrouter.ai, api.clerk.com, bumpl.cloud).
  // NOTE: no 'strict-dynamic' — it makes browsers ignore 'self'/host allowlists, which
  // breaks scripts that cannot carry the per-request nonce: ClerkProvider's
  // clerk.browser.js (no nonce support), static/error shells prerendered at build
  // time, and HTML served from the service-worker/CDN cache.
  // The sha256 hashes cover next-themes' inline bootstrap script (app/providers.tsx props)
  // and Next.js/Vercel inline bootstrap scripts observed in Report-Only checks;
  // recompute after framework/next-themes upgrades or ThemeProvider prop changes.
  const baseCspDirectives = [
    "default-src 'self'",
    "manifest-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'sha256-n46vPwSWuMC0W703pBofImv82Z26xo4LXymv0E9caPk=' 'sha256-OBTN3RiyCV4Bq7dFqZ5a2pAXjnCcCYeTJMO2I/LYKeo=' 'sha256-6BdoC6ieNoQEulVXr54wdlnDkQbmWX5Mk6Lce/KrQfs='${isDev ? " 'unsafe-eval'" : ''} ${clerkHosts}https://clerk.com https://*.clerk.accounts.dev https://cdn.protect.clerk.com https://challenges.cloudflare.com https://js.sentry-cdn.com https://browser.sentry-cdn.com https://va.vercel-scripts.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https://res.cloudinary.com https://api.cloudinary.com https://img.clerk.com https://*.r2.cloudflarestorage.com https://images.unsplash.com https://img.youtube.com https://i.ytimg.com https://covers.openlibrary.org https://encrypted-tbn0.gstatic.com https://*.tile.openstreetmap.org https://server.arcgisonline.com https://*.basemaps.cartocdn.com data: blob:",
    "font-src 'self' data:",
    "media-src 'self' https://res.cloudinary.com https://*.r2.cloudflarestorage.com https://www.youtube.com https://youtube.com data: blob:",
    `connect-src 'self' ${clerkHosts}https://clerk.com https://*.clerk.com https://*.clerk.accounts.dev https://clerk-telemetry.com https://cdn.protect.clerk.com https://challenges.cloudflare.com https://api.cloudinary.com https://*.r2.cloudflarestorage.com https://*.sentry.io https://*.ingest.sentry.io https://docs.google.com https://vitals.vercel-insights.com https://router.project-osrm.org https://img.youtube.com`,
    `frame-src 'self' ${clerkHosts}https://*.clerk.accounts.dev https://challenges.cloudflare.com https://www.youtube.com https://youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://docs.google.com`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ];

  // upgrade-insecure-requests is ignored in Report-Only CSP headers; only emit it in enforced CSP.
  const reportOnlyCspHeader = baseCspDirectives.join('; ');
  const enforcedCspHeader = (
    isDev ? baseCspDirectives : [...baseCspDirectives, 'upgrade-insecure-requests']
  ).join('; ');

  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', enforcedCspHeader);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('x-request-id', requestId);
  response.headers.set('Content-Security-Policy-Report-Only', reportOnlyCspHeader);
  return response;
}

const clerkProxy = clerkMiddleware(async (auth, request) => {
  const pathname = request.nextUrl.pathname;


  // Let Clerk handshake URLs pass through
  if (request.nextUrl.searchParams.has('__clerk_handshake')) {
    return NextResponse.next();
  }

  // Skip static assets
  if (pathname.startsWith('/_next') || pathname.match(/\.(ico|png|jpg|jpeg|svg|gif|webp|css|js)$/)) {
    return NextResponse.next();
  }

  // 1. Allow public routes without auth
  if (isPublicRoute(request)) {
    return createPageResponse(request);
  }

  const authObj = await auth();
  const { userId } = authObj;

  // 2. If not logged in, redirect to the app's custom /sign-in page (never
  //    Clerk's hosted Account Portal when NEXT_PUBLIC_CLERK_SIGN_IN_URL is unset).
  if (!userId) {
    const signInUrl = new URL('/sign-in', request.url);
    const returnTo = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    if (returnTo && returnTo !== '/sign-in') {
      signInUrl.searchParams.set('redirect_url', returnTo);
    }
    return NextResponse.redirect(signInUrl);
  }

  // 3. Always allow authenticated users to render /onboarding.
  //    NEVER redirect /onboarding -> /student based on Clerk `orgId`: a user can
  //    have an active Clerk org in their JWT while `User.onboarded === false` in
  //    Postgres, which previously caused an infinite /onboarding <-> /student 307 loop.
  //    OnboardingPage itself redirects away ONLY when the DB profile is complete.
  if (isOnboardingRoute(request)) {
    return createPageResponse(request);
  }

  // 4. Resolve DB onboarding & role status once for non-public, non-onboarding routes
  let roleData: {
    exists?: boolean;
    role?: string | null;
    hasInstitution?: boolean;
    onboarded?: boolean;
  } | null = null;

  try {
    const baseUrl = request.nextUrl.origin;
    const cookieHeader = request.headers.get('cookie') || '';
    const roleRes = await fetch(`${baseUrl}/api/user/role`, {
      headers: { cookie: cookieHeader },
      cache: 'no-store',
    });
    if (roleRes.ok) {
      roleData = await roleRes.json();
    }
  } catch {
    console.error('[Proxy] DB role/onboarding lookup failed');
  }

  // If the DB lookup succeeded and shows the user is not yet provisioned or not onboarded
  // (excluding SUPER_ADMIN, whose institutionId is intentionally null), send them to /onboarding.
  if (roleData && roleData.role !== 'SUPER_ADMIN') {
    const isProvisioned = roleData.exists !== false;
    const isOnboarded = roleData.onboarded === true || (roleData.role !== 'STUDENT' && roleData.hasInstitution === true);
    if (!isProvisioned || !isOnboarded) {
      return NextResponse.redirect(new URL('/onboarding', request.url));
    }
  }

  // 5. Prisma-first role check for protected routes
  // SECURITY: Fail closed — if role lookup fails, deny access rather than redirecting to /onboarding
  if (isProtectedRoute(request)) {
    const appRole = roleData?.role ?? null;

    if (!appRole) {
      console.warn('[Proxy] Denying access: role could not be determined');
      return NextResponse.redirect(new URL('/unauthorized', request.url));
    }

    const requiredRoles = getRouteRoleRequirement(pathname);
    if (requiredRoles && !requiredRoles.includes(appRole)) {
      console.warn(
        '[Proxy] Role mismatch on protected route',
      );
      const defaultDashboard = ROLE_TO_DEFAULT_DASHBOARD[appRole] || '/student';
      return NextResponse.redirect(new URL(defaultDashboard, request.url));
    }
  }

  return createPageResponse(request);
});

export const proxy = process.env.NODE_ENV === 'development' && process.env.MATERIALS_E2E === '1'
  ? (request: NextRequest, event: NextFetchEvent) => {
    const pathname = request.nextUrl.pathname;
    const isPublicMaterialPage = (
      pathname === '/materials' || /^\/materials\/[^/]+$/.test(pathname)
    ) && !PRIVATE_MATERIAL_PAGE_PATHS.has(pathname);
    // The public homepage is also rendered in this mode. It is safe without
    // Clerk middleware: app/page.tsx catches the missing auth context and
    // app/layout.tsx skips ClerkProvider, so browser navigations to `/` must
    // not be redirected to the unreachable clerk.localhost handshake.
    const isPublicHomePage = pathname === '/';
    return isPublicMaterialPage || isPublicHomePage ? NextResponse.next() : clerkProxy(request, event);
  }
  : clerkProxy;

export const config = {
  matcher: [
    // Clerk auto-proxy path
    '/(__clerk)(.*)',
    // All non-static page routes, including public auth pages and onboarding
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // API and tRPC routes
    '/(api|trpc)(.*)',
  ],
};