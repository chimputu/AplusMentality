import { defineConfig, devices } from '@playwright/test';
import { getMaterialsE2EServerEnvironment } from './tests/e2e/environment';

// 127.0.0.1 (not localhost): the dev server binds dual-stack by default
// (no --hostname), and Chromium intermittently failed DNS resolution for
// 'localhost' on Windows (ERR_NAME_NOT_RESOLVED). The server env already
// sets NODE_OPTIONS=--dns-result-order=ipv4first so Next's internal
// proxy to 'localhost' resolves to 127.0.0.1. See UI-012.
const baseURL = 'http://127.0.0.1:31847';

/**
 * UI audit projects: Desktop 1440x900, Tablet 768x1024,
 * Mobile 390x844 and Mobile 360x640.
 */
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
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
  projects: [
    {
      name: 'Desktop 1440x900',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'Tablet 768x1024',
      use: {
        browserName: 'chromium',
        viewport: { width: 768, height: 1024 },
        isMobile: true,
        hasTouch: true,
        userAgent:
          'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      },
    },
    {
      name: 'Mobile 390x844',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      },
    },
    {
      name: 'Mobile 360x640',
      use: {
        browserName: 'chromium',
        viewport: { width: 360, height: 640 },
        isMobile: true,
        hasTouch: true,
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
      },
    },
  ],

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
    env: getMaterialsE2EServerEnvironment(),
  },
});
