import { defineConfig, devices } from '@playwright/test';
import { config as loadDotenv } from 'dotenv';
import { getMaterialsE2EServerEnvironment } from './tests/e2e/environment';

// Load real credentials for the authed suite (E2E_DATABASE_URL from
// .env.test, Clerk pk/sk from .env.local). Without this, the authed
// webServer inherited the FAKE clerk.localhost keys baked into
// getMaterialsE2EServerEnvironment() and sign-in could never work.
loadDotenv({ path: '.env.test', quiet: true });
loadDotenv({ path: '.env.local', quiet: true });
loadDotenv({ quiet: true });

// 127.0.0.1 (not localhost): the dev server binds dual-stack by default
// (no --hostname), and Chromium intermittently failed DNS resolution for
// 'localhost' on Windows (ERR_NAME_NOT_RESOLVED). The server env already
// sets NODE_OPTIONS=--dns-result-order=ipv4first so Next's internal
// proxy to 'localhost' resolves to 127.0.0.1. See UI-012.
// E2E_BASE_URL override lets a run use a free port when 31847 is held by
// an unrelated dev server (observed repeatedly during Phase 1).
const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:31847';

/**
 * Authenticated suite (ui-audit Phase 1): enabled only with E2E_AUTHD=1
 * (`npm run test:e2e:authed`). In that mode the web server uses REAL Clerk
 * keys from .env.local (loaded by Next itself) against a LOCAL test
 * database (E2E_DATABASE_URL), and projects are: setup (auth.setup.ts →
 * tests/e2e/.auth/<role>.json via Backend-API sign-in tickets) plus one
 * project per role × viewport (360x640, 390x844, 768x1024) carrying that
 * role's storage state. Default mode (materials/public audit) is unchanged.
 */
const isAuthed = process.env.E2E_AUTHD === '1';
const e2eDatabaseUrl =
  process.env.E2E_DATABASE_URL ||
  'postgresql://postgres:password@localhost:5432/aplusmentality_test?schema=public';

const authedViewports = [
  {
    suffix: '360x640',
    use: {
      browserName: 'chromium' as const,
      viewport: { width: 360, height: 640 },
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
    },
  },
  {
    suffix: '390x844',
    use: {
      browserName: 'chromium' as const,
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    },
  },
  {
    suffix: '768x1024',
    use: {
      browserName: 'chromium' as const,
      viewport: { width: 768, height: 1024 },
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    },
  },
];

const AUTHED_ROLES = ['super_admin', 'admin', 'lecturer', 'tutor', 'student'] as const;

const publicProjects = [
  {
    name: 'Desktop 1440x900',
    testIgnore: ['**/mobile-audit-authed.spec.ts', '**/auth.setup.ts'],
    use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
  },
  {
    name: 'Tablet 768x1024',
    testIgnore: ['**/mobile-audit-authed.spec.ts', '**/auth.setup.ts'],
    use: {
      browserName: 'chromium' as const,
      viewport: { width: 768, height: 1024 },
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    },
  },
  {
    name: 'Mobile 390x844',
    testIgnore: ['**/mobile-audit-authed.spec.ts', '**/auth.setup.ts'],
    use: {
      browserName: 'chromium' as const,
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    },
  },
  {
    name: 'Mobile 360x640',
    testIgnore: ['**/mobile-audit-authed.spec.ts', '**/auth.setup.ts'],
    use: {
      browserName: 'chromium' as const,
      viewport: { width: 360, height: 640 },
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
    },
  },
];

const authedProjects = isAuthed
  ? [
      {
        name: 'setup',
        testMatch: 'auth.setup.ts',
      },
      ...AUTHED_ROLES.flatMap((role) =>
        authedViewports.map((v) => ({
          name: `authed-${role}-${v.suffix}`,
          testMatch: 'mobile-audit-authed.spec.ts',
          dependencies: ['setup'],
          use: {
            ...v.use,
            storageState: `tests/e2e/.auth/${role}.json`,
          },
        })),
      ),
    ]
  : [];

/**
 * UI audit projects: Desktop 1440x900, Tablet 768x1024,
 * Mobile 390x844 and Mobile 360x640.
 */
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  // Clerk testing-token setup (authed mode only; see global.setup.ts).
  ...(isAuthed ? { globalSetup: './tests/e2e/global.setup.ts' } : {}),
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 120_000,
  // Dev-server on-demand compilation makes first-hit element waits exceed
  // the 5s default on slower machines/CI (see UI-014).
  expect: { timeout: 30_000 },
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  /* The materials/mobile-audit suites cover required mobile and desktop viewport widths. */
  projects: [...publicProjects, ...authedProjects],

  webServer: {
    // No --hostname: Next's default dual-stack bind accepts both
    // localhost (::1) and 127.0.0.1. Pinning either single-stack family
    // broke the other (see docs/ui-audit.md UI-012).
    command: 'npx next dev --webpack --port 31847',
    url: `${baseURL}/materials`,
    // UI_AUDIT_REUSE=1 lets the mobile-audit spec run against an external
    // (e.g. production `next start`) server already listening on 31847.
    reuseExistingServer: process.env.UI_AUDIT_REUSE === '1',
    timeout: 180_000,
    env: isAuthed
      ? {
          // Real Clerk keys (loaded above from .env.local) must override the
          // fake clerk.localhost keys in the materials env. Point the app at
          // the LOCAL test database only; MATERIALS_E2E must be off so
          // ClerkProvider + auth layouts render for real.
          ...getMaterialsE2EServerEnvironment(),
          CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY ?? '',
          NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:
            process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? '',
          NEXT_PUBLIC_CLERK_DOMAIN: process.env.NEXT_PUBLIC_CLERK_DOMAIN ?? '',
          MATERIALS_E2E: '',
          DATABASE_URL: e2eDatabaseUrl,
          DIRECT_URL: e2eDatabaseUrl,
        }
      : getMaterialsE2EServerEnvironment(),
  },
});
