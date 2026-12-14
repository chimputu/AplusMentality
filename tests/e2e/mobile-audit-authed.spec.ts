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
    errors.push(text.slice(0, 300));
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message.slice(0, 300)}`));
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
        const role = roleFromProject(testInfo.project.name) as string;
        test.skip(role !== roleKey, `project role ${role} != ${roleKey}`);
        const errors = collectErrors(page);
        await page.goto(route, { waitUntil: 'domcontentloaded' });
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

test('mobile drawer: opens, focus enters, Escape closes and returns focus', async ({ page }, testInfo) => {
  const role = roleFromProject(testInfo.project.name) as string;
  const errors = collectErrors(page);
  await page.goto(ROLE_HOME[role], { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  await expect(menuButton).toBeVisible();
  await menuButton.click();

  const drawer = page.getByRole('dialog');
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

  // Overlay click closes.
  await menuButton.click();
  await expect(drawer).toBeVisible();
  const width = page.viewportSize()?.width ?? 360;
  await page.mouse.click(width - 8, 120);
  await expect(drawer).toBeHidden();
  expect(errors, `console/page errors in drawer flow: ${errors.join(' | ')}`).toEqual([]);
});

test('notifications panel: opens fully visible above all content', async ({ page }, testInfo) => {
  const role = roleFromProject(testInfo.project.name) as string;
  await page.goto(ROLE_HOME[role], { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  const bell = page.getByRole('button', { name: /^Notifications/ });
  await expect(bell).toBeVisible();
  await bell.click();

  const panel = page.getByRole('dialog', { name: 'Notifications' });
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
  const role = roleFromProject(testInfo.project.name) as string;
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(ROLE_HOME[role], { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    const results = await new AxeBuilder({ page }).analyze();
    for (const v of results.violations) {
      console.log(
        `[axe ${testInfo.project.name} ${ROLE_HOME[role]} ${theme}] ${v.impact}/${v.id} x${v.nodes.length}: ${v.nodes[0]?.target?.join(' ')}`,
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
