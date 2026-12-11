import { test, expect, type Page } from '@playwright/test';
import { config as loadDotenv } from 'dotenv';

// Matches prisma/seed-test-roles.ts (Clerk Development instance ins_3GOp1PsbkrPLRUl30Q1HOiX2ado only)
const DEV_CLERK_ROLE_USERS = {
  SUPER_ADMIN: { clerkId: 'user_3NK8TnjDZ43nKRtB3OuGARZuGU4' },
  ADMIN: { clerkId: 'user_3NK8Tv4JA7MncNKJhRpSifYeIqh' },
  LECTURER: { clerkId: 'user_3NK8TzeACiAb3olFCi9DvPAqAnO' },
  TUTOR: { clerkId: 'user_3NK8UDdyUJGUb5lHJ91kfZTrcwT' },
  STUDENT: { clerkId: 'user_3NK8UIkJXOmvcxiF1DPR76kFE9G' },
} as const;

loadDotenv({ path: '.env.local', quiet: true });
loadDotenv({ quiet: true });

const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY ?? '';
const CLERK_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '';
const HAS_DEV_CLERK =
  CLERK_SECRET_KEY.startsWith('sk_test_') && CLERK_PUBLISHABLE_KEY.startsWith('pk_test_');

async function createDevTestingToken(): Promise<string> {
  if (!CLERK_SECRET_KEY.startsWith('sk_test_')) {
    throw new Error('REFUSED: Clerk E2E tests must only run with Development sk_test_ keys.');
  }
  const res = await fetch('https://api.clerk.com/v1/testing_tokens', {
    method: 'POST',
    headers: { Authorization: `Bearer ${CLERK_SECRET_KEY}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to create Clerk testing token: ${res.status}`);
  }
  const data = (await res.json()) as { token: string };
  return data.token;
}

async function createDevSignInTicket(userId: string): Promise<string> {
  if (!CLERK_SECRET_KEY.startsWith('sk_test_')) {
    throw new Error('REFUSED: Clerk E2E tests must only run with Development sk_test_ keys.');
  }
  const res = await fetch('https://api.clerk.com/v1/sign_in_tokens', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${CLERK_SECRET_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ user_id: userId, expires_in_seconds: 300 }),
  });
  if (!res.ok) {
    throw new Error(`Failed to create Clerk sign-in token for ${userId}: ${res.status}`);
  }
  const data = (await res.json()) as { token: string };
  return data.token;
}

async function signInAsDevUser(page: Page, baseURL: string, userId: string): Promise<void> {
  const [testingToken, ticket] = await Promise.all([
    createDevTestingToken(),
    createDevSignInTicket(userId),
  ]);

  // Attach testing token to Clerk Frontend API requests to bypass dev bot protection
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (url.includes('.clerk.accounts.dev') || url.includes('/__clerk')) {
      const parsed = new URL(url);
      if (!parsed.searchParams.has('__clerk_testing_token')) {
        parsed.searchParams.set('__clerk_testing_token', testingToken);
      }
      await route.continue({ url: parsed.toString() });
      return;
    }
    await route.continue();
  });

  // Load app origin so window.Clerk initializes, then sign in via one-time ticket
  await page.goto(`${baseURL}/sign-in`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => Boolean((window as unknown as { Clerk?: { loaded?: boolean; client?: unknown } }).Clerk?.loaded),
    { timeout: 30_000 }
  );

  const status = await page.evaluate(async (tk: string) => {
    const clerk = (window as unknown as {
      Clerk: {
        client: {
          signIn: {
            create: (params: { strategy: 'ticket'; ticket: string }) => Promise<{
              status: string;
              createdSessionId?: string | null;
            }>;
          };
        };
        setActive: (params: { session: string }) => Promise<void>;
      };
    }).Clerk;

    const attempt = await clerk.client.signIn.create({ strategy: 'ticket', ticket: tk });
    if (attempt.status === 'complete' && attempt.createdSessionId) {
      await clerk.setActive({ session: attempt.createdSessionId });
    }
    return attempt.status;
  }, ticket);

  expect(status).toBe('complete');
}

test.describe('Phase 2 + Part A Live Browser Audit (Dev Clerk Instance Only)', () => {
  test.skip(!HAS_DEV_CLERK, 'Requires local Clerk Development keys (pk_test_ / sk_test_) in .env.local');

  test('public routes and /api/health render without uncaught page errors', async ({ page, baseURL }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const healthRes = await page.request.get(`${baseURL}/api/health`);
    expect(healthRes.status()).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.status).toBe('ok');

    for (const path of ['/', '/about', '/materials']) {
      const res = await page.goto(`${baseURL}${path}`, { waitUntil: 'domcontentloaded' });
      expect(res?.status(), `Route ${path} HTTP status`).toBeLessThan(400);
      await expect(page.locator('body')).toBeVisible();
    }

    // Verify stale smartcorp.example.com link is gone on /about
    await page.goto(`${baseURL}/about`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('a[href*="smartcorp.example.com"]')).toHaveCount(0);

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('STUDENT is denied /admin, /api/analytics, and cross-tenant course access', async ({ page, baseURL }) => {
    await signInAsDevUser(page, baseURL!, DEV_CLERK_ROLE_USERS.STUDENT.clerkId);

    // Role redirect check: STUDENT visiting /admin is redirected to /student
    await page.goto(`${baseURL}/admin`, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/student/);

    // Role denial: STUDENT blocked from admin analytics
    const analyticsRes = await page.evaluate(async () => {
      const r = await fetch('/api/analytics');
      return r.status;
    });
    expect(analyticsRes).toBe(403);

    // Own institution course allowed; cross-tenant Beta course denied with 403
    const [ownCourse, betaCourse] = await page.evaluate(async () => {
      const r1 = await fetch('/api/courses/test-course-alpha');
      const r2 = await fetch('/api/courses/test-course-beta');
      return [r1.status, r2.status];
    });
    expect(ownCourse).toBe(200);
    expect(betaCourse).toBe(403);
  });

  test('ADMIN is tenant-scoped to Alpha and denied Beta resources & SUPER_ADMIN endpoints', async ({ page, baseURL }) => {
    await signInAsDevUser(page, baseURL!, DEV_CLERK_ROLE_USERS.ADMIN.clerkId);

    const results = await page.evaluate(async () => {
      const analytics = (await fetch('/api/analytics')).status;
      const ownCourse = (await fetch('/api/courses/test-course-alpha')).status;
      const betaCourse = (await fetch('/api/courses/test-course-beta')).status;
      const ownAssess = (await fetch('/api/admin/assessments/test-assessment-alpha')).status;
      const betaAssess = (await fetch('/api/admin/assessments/test-assessment-beta')).status;
      const superExport = (await fetch('/api/export/users')).status;
      const superCreateUni = (
        await fetch('/api/admin/universities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Rogue U', code: 'rogue-u' }),
        })
      ).status;
      return { analytics, ownCourse, betaCourse, ownAssess, betaAssess, superExport, superCreateUni };
    });

    expect(results.analytics).toBe(200);
    expect(results.ownCourse).toBe(200);
    expect(results.betaCourse).toBe(403);
    expect(results.ownAssess).toBe(200);
    expect(results.betaAssess).toBe(403);
    expect(results.superExport).toBe(403);
    expect(results.superCreateUni).toBe(403);
  });

  test('LECTURER and TUTOR are denied /admin and /api/analytics', async ({ browser, baseURL }) => {
    for (const [role, expectedPath] of [
      ['LECTURER', /\/lecturer/],
      ['TUTOR', /\/tutor/],
    ] as const) {
      const context = await browser.newContext();
      const page = await context.newPage();
      await signInAsDevUser(page, baseURL!, DEV_CLERK_ROLE_USERS[role].clerkId);

      await page.goto(`${baseURL}/admin`, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(expectedPath);

      const analyticsStatus = await page.evaluate(async () => (await fetch('/api/analytics')).status);
      expect(analyticsStatus).toBe(403);
      await context.close();
    }
  });

  test('SUPER_ADMIN has global access across Alpha and Beta resources', async ({ page, baseURL }) => {
    await signInAsDevUser(page, baseURL!, DEV_CLERK_ROLE_USERS.SUPER_ADMIN.clerkId);

    const results = await page.evaluate(async () => {
      const analytics = (await fetch('/api/analytics')).status;
      const alphaCourse = (await fetch('/api/courses/test-course-alpha')).status;
      const betaCourse = (await fetch('/api/courses/test-course-beta')).status;
      const betaAssess = (await fetch('/api/admin/assessments/test-assessment-beta')).status;
      return { analytics, alphaCourse, betaCourse, betaAssess };
    });

    expect(results.analytics).toBe(200);
    expect(results.alphaCourse).toBe(200);
    expect(results.betaCourse).toBe(200);
    expect(results.betaAssess).toBe(200);
  });
});
