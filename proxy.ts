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
  '/download(.*)',
  '/privacy-policy(.*)',
  '/terms-of-service(.*)',
  '/api/chat(.*)',
  '/api/subscribe(.*)',
  '/api/webhooks(.*)',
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
]);

// Map route prefixes to allowed app roles
// SECURITY: TUTOR and LECTURER are NOT interchangeable — each has their own dashboard
const routeRoleRequirements: Record<string, string[]> = {
  '/admin': ['ADMIN', 'SUPER_ADMIN'],
  '/tutor': ['TUTOR'],
  '/lecturer': ['LECTURER'],
  '/student': ['STUDENT'],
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
  const cspHeader = [
    "default-src 'self'",
    "manifest-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''} ${clerkHosts}https://clerk.com https://*.clerk.accounts.dev https://cdn.protect.clerk.com https://challenges.cloudflare.com https://js.sentry-cdn.com https://browser.sentry-cdn.com https://va.vercel-scripts.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https://res.cloudinary.com https://img.clerk.com https://*.r2.cloudflarestorage.com https://images.unsplash.com https://img.youtube.com https://covers.openlibrary.org https://encrypted-tbn0.gstatic.com data: blob:",
    "font-src 'self' data:",
    "media-src 'self' https://res.cloudinary.com https://*.r2.cloudflarestorage.com https://www.youtube.com https://youtube.com blob:",
    `connect-src 'self' ${clerkHosts}https://clerk.com https://*.clerk.com https://*.clerk.accounts.dev https://clerk-telemetry.com https://cdn.protect.clerk.com https://challenges.cloudflare.com https://api.cloudinary.com https://*.r2.cloudflarestorage.com https://*.sentry.io https://*.ingest.sentry.io https://docs.google.com https://vitals.vercel-insights.com`,
    `frame-src 'self' ${clerkHosts}https://*.clerk.accounts.dev https://challenges.cloudflare.com https://www.youtube.com https://youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://docs.google.com`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');

  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', cspHeader);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('x-request-id', requestId);
  response.headers.set('Content-Security-Policy-Report-Only', cspHeader);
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
  const { userId, orgId } = authObj;


  // 2. If not logged in, redirect to sign-in
  if (!userId) {
    return authObj.redirectToSignIn();
  }

  // 3. If logged in but NO organization, force them to onboarding
  if (userId && !orgId) {
    // CRITICAL: If they are ALREADY on onboarding, let them stay there!
    if (isOnboardingRoute(request)) {
      return createPageResponse(request);
    }

    // Check if the user is already onboarded in Prisma. If so, let them through
    // even without an active org session — this breaks the redirect loop on mobile
    // where the Clerk org may not be activated in the session after onboarding.
    try {
      const baseUrl = request.nextUrl.origin;
      const cookieHeader = request.headers.get('cookie') || '';
      const roleRes = await fetch(`${baseUrl}/api/user/role`, {
        headers: { cookie: cookieHeader },
        cache: 'no-store',
      });
      if (roleRes.ok) {
        const roleData = await roleRes.json();
        if (roleData?.onboarded === true) {
          // User is onboarded but has no active org in session — allow through
          // The role check at step 5 will still enforce proper route access
          return createPageResponse(request);
        }
      }
    } catch {
      console.error('[Proxy] Onboarded check failed');
    }

    const onboardingUrl = new URL('/onboarding', request.url);
    return NextResponse.redirect(onboardingUrl);
  }

  // 4. If logged in AND has org, they shouldn't be on onboarding anymore
  if (userId && orgId && isOnboardingRoute(request)) {
    const dashboardUrl = new URL('/student', request.url);
    return NextResponse.redirect(dashboardUrl);
  }

  // 5. Prisma-first role check for protected routes
  // SECURITY: Fail closed — if role lookup fails, deny access rather than redirecting
  if (isProtectedRoute(request)) {
    let appRole: string | null = null;
    try {
      const baseUrl = request.nextUrl.origin;
      const cookieHeader = request.headers.get('cookie') || '';
      const dbRoleRes = await fetch(`${baseUrl}/api/user/role`, {
        headers: { cookie: cookieHeader },
        cache: 'no-store',
      });
      if (dbRoleRes.ok) {
        const dbRoleData = await dbRoleRes.json();
        if (dbRoleData?.role) {
          appRole = dbRoleData.role;
        }
      }
    } catch {
      console.error('[Proxy] DB role lookup failed');
    }

    // SECURITY: Fail closed — if we cannot determine the role, deny access
    // Do not redirect to onboarding, as that would grant access to the protected route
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
    return isPublicMaterialPage ? NextResponse.next() : clerkProxy(request, event);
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