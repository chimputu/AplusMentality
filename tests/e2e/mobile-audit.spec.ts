import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Mobile / UI-consistency audit (see docs/ui-audit.md).
 * Runs once per project in playwright.config.ts:
 * Desktop 1440x900, Tablet 768x1024, Mobile 390x844, Mobile 360x640.
 *
 * Authenticated dashboards require a real Clerk session + seeded DB and
 * cannot be reached from this MATERIALS_E2E server (Clerk bypassed,
 * DATABASE_URL intentionally unreachable). Those routes are visited and
 * the redirect/landing state is asserted + screenshotted here, and the
 * report states explicitly that the authenticated interiors were NOT
 * verified end-to-end in the browser (see docs/ui-audit.md §0).
 */

const SCREENSHOT_DIR = path.join(process.cwd(), 'tests', 'e2e', 'screenshots');

function slug(route: string): string {
  return route.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home';
}

async function screenshot(page: Page, testInfo: { project: { name: string } }, name: string) {
  const dir = path.join(SCREENSHOT_DIR, testInfo.project.name.replace(/[^a-z0-9]+/gi, '-'));
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${slug(name)}.png`), fullPage: false });
}

async function assertNoHorizontalOverflow(page: Page, route: string) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      { message: `${route} must not scroll horizontally` },
    )
    .toBe(true);
}

async function assertViewportMeta(page: Page) {
  const meta = page.locator('meta[name="viewport"]');
  await expect(meta).toHaveCount(1);
  const content = (await meta.getAttribute('content')) ?? '';
  expect(content).toContain('width=device-width');
}

interface SmallTarget {
  label: string;
  w: number;
  h: number;
}

/** Visible interactive elements smaller than 44x44 (WCAG 2.5.8 / Apple HIG). */
async function smallTouchTargets(page: Page): Promise<SmallTarget[]> {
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
        const label =
          el.getAttribute('aria-label') ||
          el.textContent?.trim().replace(/\s+/g, ' ').slice(0, 40) ||
          el.tagName;
        out.push({ label, w: Math.round(r.width), h: Math.round(r.height) });
      }
    }
    return out;
  });
}

async function inputFontSizes(page: Page): Promise<number[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('input, textarea, select'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (el as HTMLInputElement).type !== 'hidden';
      })
      .map((el) => parseFloat(getComputedStyle(el).fontSize)),
  );
}

const PUBLIC_ROUTES = [
  '/',
  '/about',
  '/pricing',
  '/blog',
  '/courses',
  '/universities',
  '/download',
  '/search',
  '/docs',
  '/privacy-policy',
  '/terms-of-service',
  '/offline',
  '/unauthorized',
  '/ai-assistant',
];

// Representative authenticated route per role (platform admin, institution
// admin share /admin, lecturer, tutor, student) + materials flows.
const ROLE_ROUTES: Array<{ role: string; route: string }> = [
  { role: 'platform-admin (SUPER_ADMIN)', route: '/admin' },
  { role: 'institution-admin (ADMIN)', route: '/admin/users' },
  { role: 'lecturer', route: '/lecturer' },
  { role: 'tutor', route: '/tutor' },
  { role: 'student', route: '/student' },
  { role: 'student', route: '/student/courses' },
  { role: 'materials-library', route: '/materials' },
  { role: 'materials-contribute', route: '/materials/contribute' },
  { role: 'auth', route: '/sign-in' },
  { role: 'auth', route: '/sign-up' },
];

test.beforeEach(async ({ page }) => {
  page.setDefaultNavigationTimeout(60_000);
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    // Clerk's browser SDK must load for real, otherwise the sign-in page
    // handshake-loops (ERR_TOO_MANY_REDIRECTS on protected routes) — that
    // is a harness artifact, not app behaviour. Everything else external
    // (images, analytics) stays blocked for determinism.
    const isClerkCdn =
      url.hostname.endsWith('.clerk.accounts.dev') || url.hostname === 'clerk.com';
    if (
      url.origin === 'http://localhost:31847' ||
      url.origin === 'http://127.0.0.1:31847' ||
      isClerkCdn
    ) {
      await route.continue();
    } else {
      await route.abort();
    }
  });
});

for (const route of PUBLIC_ROUTES) {
  test(`public ${route}: no horizontal scroll, viewport meta, screenshot`, async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);
    await screenshot(page, testInfo, route);
    await assertViewportMeta(page);
    await assertNoHorizontalOverflow(page, route);
    // Inputs must be >=16px on <768px viewports (prevents iOS focus zoom).
    const width = page.viewportSize()?.width ?? 0;
    if (width < 768) {
      const sizes = await inputFontSizes(page);
      for (const size of sizes) expect(size, `input font-size ${size}px on ${route}`).toBeGreaterThanOrEqual(16);
    }
    expect(errors, `uncaught errors on ${route}: ${errors.join(' | ')}`).toEqual([]);
  });
}

test('touch targets >= 44px on home + materials (soft-reported)', async ({ page }, testInfo) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await screenshot(page, testInfo, '/');
  const small = await smallTouchTargets(page);
  // Recorded as an annotation so sub-44 targets are visible in the report
  // without masking the hard overflow/viewport failures.
  test.info().annotations.push({
    type: 'small-touch-targets',
    description: `${small.length}: ${small.map((t) => `${t.label} ${t.w}x${t.h}`).join('; ')}`,
  });
  console.log(
    `[touch-targets ${testInfo.project.name}] ${small.length} sub-44px: ${small
      .map((t) => `${t.label} ${t.w}x${t.h}`)
      .join('; ')}`,
  );
  await assertNoHorizontalOverflow(page, '/');
});

test('axe: no critical/serious violations on main content (light + dark)', async ({
  page,
}, testInfo) => {
  for (const route of ['/', '/pricing', '/about'] as const) {
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1200);
      await screenshot(page, testInfo, `${route}-${theme}`);
      // Homepage has no <main> landmark (content is wrapped in
      // div#main-content by the root layout — UI-017); scope axe there.
      const results = await new AxeBuilder({ page }).include('#main-content').analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );
      test.info().annotations.push({
        type: 'axe',
        description: `${route} ${theme}: ${results.violations
          .map((v) => `${v.impact}/${v.id} x${v.nodes.length}`)
          .join(', ') || 'clean'}`,
      });
      console.log(
        `[axe ${testInfo.project.name} ${route} ${theme}] ${results.violations
          .map((v) => `${v.impact}/${v.id} x${v.nodes.length}: ${v.nodes[0]?.target?.join(' ')}`)
          .join(' | ') || 'clean'}`,
      );
      expect(
        blocking,
        `${route} (${theme}) axe critical/serious: ${blocking.map((v) => v.id).join(', ')}`,
      ).toEqual([]);
    }
  }
});

for (const { role, route } of ROLE_ROUTES) {
  test(`role route ${role} ${route}: landing state has no horizontal scroll`, async ({
    page,
  }, testInfo) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    await screenshot(page, testInfo, `${role}-${route}`);
    await assertViewportMeta(page);
    await assertNoHorizontalOverflow(page, `${role} ${route}`);
  });
}

/**
 * Materials viewer per mime type. DOCX/PPTX/XLSX (and unsupported types)
 * are download-only by design (canPreview=false in MaterialViewer);
 * PDF/image/video/audio/text render inline previews.
 */
const FORMATS: Array<{
  mimeType: string;
  originalName: string;
  expectDownload: boolean;
  expectPreview?: RegExp;
}> = [
  { mimeType: 'application/pdf', originalName: 'notes.pdf', expectDownload: true, expectPreview: /PDF reader|Preparing PDF/i },
  { mimeType: 'image/png', originalName: 'diagram.png', expectDownload: true, expectPreview: /img/i },
  { mimeType: 'video/mp4', originalName: 'lecture.mp4', expectDownload: true },
  { mimeType: 'audio/mpeg', originalName: 'lecture.mp3', expectDownload: true },
  {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    originalName: 'notes.docx',
    expectDownload: true,
  },
  {
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    originalName: 'slides.pptx',
    expectDownload: true,
  },
  {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    originalName: 'grades.xlsx',
    expectDownload: true,
  },
  { mimeType: 'application/x-msdownload', originalName: 'setup.exe', expectDownload: true },
  { mimeType: 'text/plain', originalName: 'notes.txt', expectDownload: true },
];

test('material viewer: every format fits viewport, download always offered', async ({
  page,
}, testInfo) => {
  // 9 formats x dev compile/hydration cycles exceed the 120s default test timeout.
  test.setTimeout(600_000);
  let current: (typeof FORMATS)[number] = FORMATS[0];
  // Single handler pair for all iterations (re-registering per iteration
  // stacks handlers and the first-match wins with stale fixtures).
  await page.route((url) => url.pathname === '/api/materials/fmt-e2e', async (route) => {
    const fmt = current;
      await route.fulfill({
        json: {
          id: 'fmt-e2e',
          title: `Format probe ${fmt.originalName}`,
          description: 'Audit fixture',
          type: 'NOTES',
          visibility: 'PUBLIC',
          year: 2026,
          week: 1,
          externalUrl: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          course: { id: 'c1', code: 'BIO101', title: 'Cell Biology' },
          tags: [],
          isBookmarked: false,
          downloadCount: 0,
          status: 'PUBLISHED',
          progress: null,
          file: {
            id: 'file-e2e',
            originalName: fmt.originalName,
            mimeType: fmt.mimeType,
            sizeBytes: 2048,
          },
        },
      });
  });
  await page.route((url) => url.pathname === '/api/materials/fmt-e2e/download', async (route) => {
    await route.fulfill({ json: { url: 'http://127.0.0.1:31847/fmt-e2e-file' } });
  });
  for (const fmt of FORMATS) {
    current = fmt;
    await page.goto('/materials/fmt-e2e', { waitUntil: 'domcontentloaded' });
    const download = page.getByRole('button', { name: /^Download$/ }).first();
    try {
      await expect(download).toBeVisible({ timeout: 20_000 });
    } catch {
      // Dev-mode iteration flake: a cold compile can leave the viewer on
      // its loading skeleton; one reload (now warm) must recover it.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(download).toBeVisible({ timeout: 30_000 });
    }
    await page.waitForTimeout(600);
    await screenshot(page, testInfo, `viewer-${fmt.originalName}`);
    await assertNoHorizontalOverflow(page, `viewer ${fmt.originalName}`);
    await expect(download).toBeVisible();
  }
});
