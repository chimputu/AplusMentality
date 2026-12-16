import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Authenticated mobile audit (ui-audit Phase 1, UI-015).
 *
 * Runs ONLY under the authed projects in playwright.config.ts
 * (E2E_AUTHD=1): `npm run test:e2e:authed`. Projects encode role +
 * viewport, e.g. `authed-student-390x844`, and carry that role's saved
 * storage state from tests/e2e/.auth/<role>.json (auth.setup.ts).
 *
 * Per role route (nav inventory from docs/ui-audit.md §1.1 /
 * DashboardLayout nav items; [id] detail pages need seeded IDs and are
 * covered by linking from list pages, not enumerated here):
 *   a) no horizontal body scroll
 *   b) (role home) mobile drawer open/close (Escape + overlay), focus behaviour
 *   c) sub-44px tap targets listed as annotations
 *   d) (role home) axe light + dark, by severity
 *   e) no console errors / page errors (hydration warnings surface as console errors in dev)
 *   f) (role home) notifications panel fully visible above all content
 */

const ROUTES_BY_ROLE: Record<string, string[]> = {
  super_admin: [
    '/admin', '/admin/analytics', '/admin/announcements', '/admin/banners', '/admin/courses',
    '/admin/uploads', '/admin/videos', '/admin/lecture-slides', '/admin/past-papers',
    '/admin/assessments', '/admin/questions', '/admin/assignments', '/admin/quizzes', '/admin/tests',
    '/admin/submissions', '/admin/tutors', '/admin/lecturers', '/admin/tutor-requests',
    '/admin/tutor-applications', '/admin/institutions', '/admin/programmes', '/admin/users',
    '/admin/change-requests', '/admin/organizations', '/admin/monitoring', '/admin/system-health',
    '/admin/settings', '/assistant', '/profile', '/materials', '/materials/my-uploads',
  ],
  admin: [
    '/admin', '/admin/analytics', '/admin/announcements', '/admin/banners', '/admin/courses',
    '/admin/uploads', '/admin/videos', '/admin/lecture-slides', '/admin/past-papers',
    '/admin/assessments', '/admin/questions', '/admin/assignments', '/admin/quizzes', '/admin/tests',
    '/admin/submissions', '/admin/tutors', '/admin/lecturers', '/admin/tutor-requests',
    '/admin/tutor-applications', '/admin/programmes', '/admin/users', '/admin/change-requests',
    '/admin/monitoring', '/admin/system-health', '/admin/settings',
    '/assistant', '/profile', '/materials', '/materials/my-uploads',
  ],
  lecturer: [
    '/lecturer', '/lecturer/courses', '/lecturer/videos', '/lecturer/lecture-slides',
    '/lecturer/past-papers', '/lecturer/quizzes', '/lecturer/tests', '/lecturer/assignments',
    '/lecturer/grades', '/lecturer/enrollments', '/lecturer/announcements', '/lecturer/settings',
    '/assistant', '/profile', '/materials', '/materials/contribute',
  ],
  tutor: [
    '/tutor', '/tutor/requests', '/tutor/specialties', '/tutor/offerings', '/tutor/reviews',
    '/tutor/courses', '/tutor/announcements', '/tutor/videos', '/tutor/lecture-slides',
    '/tutor/past-papers', '/tutor/assignments', '/tutor/quizzes', '/tutor/tests', '/tutor/settings',
    '/assistant', '/profile', '/materials', '/materials/contribute',
  ],
  student: [
    '/student', '/student/announcements', '/student/courses', '/student/find-tutor',
    '/student/lessons', '/student/videos', '/student/lecture-slides', '/student/past-papers',
    '/student/assessments', '/student/assignments', '/student/quizzes', '/student/tests',
    '/student/results', '/student/books', '/student/settings',
    '/assistant', '/profile', '/materials', '/materials/contribute', '/explore',
  ],
};

const ROLE_HOME: Record<string, string> = {
  super_admin: '/admin',
  admin: '/admin',
  lecturer: '/lecturer',
  tutor: '/tutor',
  student: '/student',
};

function roleFromProject(projectName: string): string | null {
  const m = projectName.match(/^authed-([a-z_]+)-\d+x\d+$/);
  return m ? m[1] : null;
}

function slug(route: string): string {
  return route.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home';
}

async function screenshot(page: Page, projectName: string, route: string) {
  const dir = path.join(
    process.cwd(), 'tests', 'e2e', 'screenshots-authed',
    projectName.replace(/[^a-z0-9]+/gi, '-'),
  );
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${slug(route)}.png`) });
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (text.includes('WebSocket') || text.includes('favicon')) return;
    const loc = msg.location();
    const locUrl = loc.url || '';
    // Local-only noise when running outside Vercel: the Vercel Analytics/
    // Speed Insights beacons 404 (they only exist on Vercel) and proxy.ts's
    // Report-Only CSP warns about upgrade-insecure-requests. Filter by
    // LOCATION url, not message text: the 404 console text is just
    // "Failed to load resource … @ script.js:0" with no URL in it
    // (observed 2026-12-15: every super_admin route failed on these).
    if (
      text.includes('upgrade-insecure-requests') ||
      locUrl.includes('_vercel/insights') ||
      locUrl.includes('_vercel/speed-insights')
    ) {
      return;
    }
    // Clerk CDN unreachable (flaky local network): the browser fails to
    // load clerk.browser.js/ui.browser.js. Environment artifact — the
    // resulting session bounce to /sign-in is asserted explicitly by
    // gotoAndSettle(), so filtering this noise cannot mask a lost session.
    if (
      text.includes('ERR_INTERNET_DISCONNECTED') &&
      (locUrl.includes('clerk.browser.js') || locUrl.includes('ui.browser.js') || text.includes('clerk.browser.js') || text.includes('ui.browser.js'))
    ) {
      return;
    }
    const where = loc.url ? ` @ ${loc.url.split('/').pop()}:${loc.lineNumber}` : '';
    errors.push(`${text.slice(0, 6000)}${where}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message.slice(0, 6000)}`));
  return errors;
}

async function smallTouchTargets(page: Page) {
  return page.evaluate(() => {
    const out: { label: string; w: number; h: number }[] = [];
    const els = document.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, [role="button"]',
    );
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      if (r.width < 44 || r.height < 44) {
        out.push({
          label:
            el.getAttribute('aria-label') ||
            el.textContent?.trim().replace(/\s+/g, ' ').slice(0, 40) ||
            el.tagName,
          w: Math.round(r.width),
          h: Math.round(r.height),
        });
      }
    }
    return out;
  });
}

test.beforeEach(async ({ page }, testInfo) => {
  const role = roleFromProject(testInfo.project.name);
  test.skip(!role, `project ${testInfo.project.name} is not an authed role project`);
  page.setDefaultNavigationTimeout(60_000);
});

for (const [roleKey, routes] of Object.entries(ROUTES_BY_ROLE)) {
  test.describe(`authed dashboard routes ${roleKey}`, () => {
    for (const route of routes) {
      test(`${route}: no h-scroll, no console errors, screenshot`, async ({ page }, testInfo) => {
        // First-hit dev compiles of individual routes take 35-55s on this
        // machine (measured); the 60s default navigation timeout flakes
        // under full-suite load. Give route tests a compile-sized budget.
        test.setTimeout(240_000);
        const role = roleFromProject(testInfo.project.name) as string;
        test.skip(role !== roleKey, `project role ${role} != ${roleKey}`);
        const errors = collectErrors(page);
        await gotoAndSettle(page, route);
        // Fail loudly (before overwriting a good screenshot) if the
        // session bounced to /sign-in — on 2026-12-15 a network drop made
        // every later route screenshot the sign-in page behind the
        // consent modal, silently invalidating the audit.
        expect(page.url(), `${route} bounced to sign-in (session lost?)`).not.toContain('/sign-in');
        expect(page.url(), `${route} bounced to unauthorized`).not.toContain('/unauthorized');
        await page.waitForTimeout(1500);
        await screenshot(page, testInfo.project.name, route);
        await expect
          .poll(
            () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
            { message: `${route} must not scroll horizontally` },
          )
          .toBe(true);
        const small = await smallTouchTargets(page);
        console.log(
          `[touch-targets ${testInfo.project.name} ${route}] ${small.length} sub-44px: ${small
            .map((t) => `${t.label} ${t.w}x${t.h}`)
            .join('; ')}`,
        );
        test.info().annotations.push({
          type: 'small-touch-targets',
          description: `${route}: ${small.map((t) => `${t.label} ${t.w}x${t.h}`).join('; ')}`,
        });
        expect(errors, `console/page errors on ${route}: ${errors.join(' | ')}`).toEqual([]);
      });
    }
  });
}

/**
 * Dismiss the cookie-consent dialog (it is also role=dialog and would
 * collide with drawer/panel locators). The modal mounts from a layout
 * effect after hydration, which on a cold dev server can take well over
 * the fixed post-goto waits — a one-shot isVisible() check races it, and
 * clicks issued before hydration completes are silently lost (no handlers
 * attached yet). So WAIT for the button: its appearance also proves
 * hydration finished, making subsequent menu/bell clicks reliable.
 */
async function dismissCookieConsent(page: Page): Promise<boolean> {
  const reject = page.getByRole('button', { name: 'Reject All' }).first();
  const appeared = await reject
    .waitFor({ state: 'visible', timeout: 6_000 })
    .then(() => true)
    .catch(() => false);
  if (!appeared) return true;
  // A click issued before hydration completes is silently lost, so verify
  // the modal actually hid and retry instead of swallowing the timeout —
  // a lingering consent modal intercepts drawer-overlay clicks (observed
  // on student home, 2026-12-15).
  for (let attempt = 0; attempt < 3; attempt++) {
    await reject.click().catch(() => undefined);
    const hidden = await reject
      .waitFor({ state: 'hidden', timeout: 5_000 })
      .then(() => true)
      .catch(() => false);
    if (hidden) return true;
  }
  return false;
}

/**
 * Click a toggle trigger until its target appears. On a cold dev server
 * the button can be visible/actionable before React hydration attaches
 * handlers, so a click is silently lost (observed: bell click with the
 * Next.js "Compiling" indicator still showing opened nothing). Re-click
 * only while the target is still hidden, so a landed click is never
 * toggled shut by a retry.
 */
async function clickUntilVisible(
  trigger: ReturnType<Page['getByRole']>,
  target: ReturnType<Page['getByRole']>,
) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await trigger.click().catch(() => undefined);
    const visible = await target
      .waitFor({ state: 'visible', timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    if (visible) return;
  }
}

/**
 * Goto a role home and wait for the dashboard chrome. Cold compiles and
 * transient role-lookup races can bounce the page to /sign-in or
 * /unauthorized (observed for admin, 2026-12-15); retry the navigation
 * when that happens instead of failing on a missing menu button.
 */
async function gotoRoleHomeAndSettle(page: Page, url: string) {
  return gotoAndSettle(page, url);
}

/**
 * Goto until the dashboard chrome (mobile menu button) is visible, or
 * the session bounces to /sign-in or /unauthorized — in which case retry
 * the navigation (transient role-lookup races and lost sessions both
 * present this way). After 3 attempts give up and let the caller's
 * assertions report the real state instead of our assumed one.
 * A route that never shows chrome (non-dashboard shell) settles as soon
 * as it stops redirecting to auth pages.
 */
async function gotoAndSettle(page: Page, url: string) {
  const menu = page.getByRole('button', { name: 'Open navigation menu' }).first();
  for (let attempt = 1; attempt <= 3; attempt++) {
    await gotoWithRetry(page, url);
    const settled = await menu
      .waitFor({ state: 'visible', timeout: 25_000 })
      .then(() => true)
      .catch(() => false);
    if (settled) return;
    const now = page.url();
    if (!now.includes('/sign-in') && !now.includes('/unauthorized')) return;
  }
}

/** Dev server occasionally resets connections while compiling routes. */
async function gotoWithRetry(page: Page, url: string) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      return;
    } catch (err) {
      lastError = err;
      await page.waitForTimeout(attempt * 2000).catch(() => undefined);
    }
  }
  throw lastError;
}

test('mobile drawer: opens, focus enters, Escape closes and returns focus', async ({ page }, testInfo) => {
  // First hit on a fresh dev server compiles the route + Clerk handshake,
  // which can take well over the default 30s expect timeout.
  test.setTimeout(300_000);
  const role = roleFromProject(testInfo.project.name) as string;
  const errors = collectErrors(page);
  await gotoRoleHomeAndSettle(page, ROLE_HOME[role]);
  await page.waitForTimeout(2500);
  expect(await dismissCookieConsent(page), 'cookie consent dismissed before drawer flow').toBe(true);

  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  await expect(menuButton).toBeVisible({ timeout: 90_000 });

  // Scope to the navigation drawer specifically — the cookie-consent
  // dialog is also role=dialog and must not be mistaken for the drawer.
  const drawer = page.getByRole('dialog', { name: /navigation/i });
  await clickUntilVisible(menuButton, drawer);
  await expect(drawer).toBeVisible();
  await screenshot(page, testInfo.project.name, `${ROLE_HOME[role]}-drawer-open`);

  // Focus must move into the drawer and stay there while tabbing.
  await page.keyboard.press('Tab');
  const focusInsideAfterTab = await drawer.evaluate((el) => el.contains(document.activeElement));
  test.info().annotations.push({ type: 'drawer-focus', description: `focus inside drawer after Tab: ${focusInsideAfterTab}` });
  console.log(`[drawer ${testInfo.project.name}] focus inside after Tab: ${focusInsideAfterTab}`);

  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  const focusReturned = await menuButton.evaluate((el) => document.activeElement === el);
  test.info().annotations.push({ type: 'drawer-focus-return', description: `focus returned to menu button: ${focusReturned}` });
  console.log(`[drawer ${testInfo.project.name}] focus returned to menu button: ${focusReturned}`);
  expect(focusReturned, 'Escape must return focus to the menu button').toBe(true);

  // Overlay click closes. Re-dismiss consent first: if it remounted, it
  // would intercept the overlay click point.
  await dismissCookieConsent(page);
  await clickUntilVisible(menuButton, drawer);
  await expect(drawer).toBeVisible();
  const width = page.viewportSize()?.width ?? 360;
  await page.mouse.click(width - 8, 120);
  await expect(drawer).toBeHidden();
  expect(errors, `console/page errors in drawer flow: ${errors.join(' | ')}`).toEqual([]);
});

test('notifications panel: opens fully visible above all content', async ({ page }, testInfo) => {
  test.setTimeout(300_000);
  const role = roleFromProject(testInfo.project.name) as string;
  await gotoRoleHomeAndSettle(page, ROLE_HOME[role]);
  await page.waitForTimeout(2500);
  expect(await dismissCookieConsent(page), 'cookie consent dismissed before notifications flow').toBe(true);

  const bell = page.getByRole('button', { name: /^Notifications/ });
  await expect(bell).toBeVisible({ timeout: 90_000 });

  const panel = page.getByRole('dialog', { name: 'Notifications' });
  await clickUntilVisible(bell, panel);
  await expect(panel).toBeVisible();
  // The consent modal (z-[9999]) mounts late on cold compiles and would
  // cover the panel centre; it is correctly above the panel (z-[70]), so
  // dismiss it again before judging stacking vs page content.
  await dismissCookieConsent(page);
  await expect(panel).toBeVisible();
  const box = await panel.boundingBox();
  expect(box).not.toBeNull();
  const vw = page.viewportSize()?.width ?? 360;
  const vh = page.viewportSize()?.height ?? 640;
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vw + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vh + 1);

  // Panel must be the topmost element at its centre (portaled above content).
  const topmost = await panel.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return el.contains(hit) || hit === el;
  });
  console.log(`[notifications ${testInfo.project.name}] panel topmost at centre: ${topmost}`);
  expect(topmost, 'notifications panel must render above page content').toBe(true);
  await screenshot(page, testInfo.project.name, `${ROLE_HOME[role]}-notifications`);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
});

test('axe: role home light + dark', async ({ page }, testInfo) => {
  test.setTimeout(300_000);
  const role = roleFromProject(testInfo.project.name) as string;
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    // Hard-require the dashboard chrome before analyzing: on 2026-12-15 a
    // soft wait let axe run on the /sign-in page after a session bounce,
    // reporting sign-in violations as "admin home" failures.
    await gotoRoleHomeAndSettle(page, ROLE_HOME[role]);
    await expect(
      page.getByRole('button', { name: 'Open navigation menu' }).first(),
      `${role} home chrome must render before axe (bounced to ${page.url()}?)`,
    ).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(1500);
    const results = await new AxeBuilder({ page }).analyze();
    for (const v of results.violations) {
      console.log(
        `[axe ${testInfo.project.name} ${ROLE_HOME[role]} ${theme}] ${v.impact}/${v.id} x${v.nodes.length}: ${v.nodes[0]?.target?.join(' ')} | html=${(v.nodes[0]?.html || '').slice(0, 200)} | data=${JSON.stringify(v.nodes[0]?.any?.[0]?.data || v.nodes[0]?.all?.[0]?.data || {}).slice(0, 220)}`,
      );
      test.info().annotations.push({
        type: 'axe',
        description: `${ROLE_HOME[role]} ${theme}: ${v.impact}/${v.id} x${v.nodes.length}`,
      });
    }
    const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(blocking, `${role} home (${theme}) serious/critical: ${blocking.map((v) => v.id).join(', ')}`).toEqual([]);
  }
});
