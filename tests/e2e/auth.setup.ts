import { clerk } from '@clerk/testing/playwright';
import { expect, test as setup } from '@playwright/test';
import { config as loadDotenv } from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Authenticated-suite setup (project "setup" in playwright.config.ts,
 * E2E_AUTHD=1). Signs in each role with a Backend-API sign-in ticket
 * (`clerk.signIn({ emailAddress })` creates the ticket with
 * CLERK_SECRET_KEY internally — no passwords needed) and saves Playwright
 * storage state to tests/e2e/.auth/<role>.json (git-ignored).
 *
 * Also the empirical pk/sk pairing test (UI-015): if the publishable key
 * (browser) and secret key (ticket creation) are different Clerk
 * instances, ticket redemption fails here.
 */

loadDotenv({ path: '.env.test', quiet: true });
loadDotenv({ path: '.env.local', quiet: true });
loadDotenv({ quiet: true });

export const AUTH_ROLES = [
  { role: 'SUPER_ADMIN', home: '/admin', storage: 'super_admin' },
  { role: 'ADMIN', home: '/admin', storage: 'admin' },
  { role: 'LECTURER', home: '/lecturer', storage: 'lecturer' },
  { role: 'TUTOR', home: '/tutor', storage: 'tutor' },
  { role: 'STUDENT', home: '/student', storage: 'student' },
] as const;

const DEFAULT_EMAILS: Record<string, string> = {
  SUPER_ADMIN: 'e2e-super-admin+clerk_test@example.com',
  ADMIN: 'e2e-admin+clerk_test@example.com',
  LECTURER: 'e2e-lecturer+clerk_test@example.com',
  TUTOR: 'e2e-tutor+clerk_test@example.com',
  STUDENT: 'e2e-student+clerk_test@example.com',
};

for (const { role, home, storage } of AUTH_ROLES) {
  setup(`sign in ${role} and save storage state`, async ({ page }) => {
    // Ticket attempts against a flaky Clerk network (intermittent DNS
    // timeouts to api.clerk.com observed) plus first-hit dev compiles of
    // /sign-in (event-loop-blocking; connections refused meanwhile) can
    // exceed the global 120s test timeout; give each sign-in its own budget.
    setup.setTimeout(600_000);
    const email = process.env[`E2E_${role}_EMAIL`] || DEFAULT_EMAILS[role];
    expect(email, `E2E_${role}_EMAIL must be set (see .env.test.example)`).toBeTruthy();

    // Ticket creation/redemption hits api.clerk.com + the Clerk frontend
    // API, which intermittently time out on flaky networks — retry the
    // whole sign-in (fresh page load) up to 6 times per role, with a
    // compile-sized navigation timeout and growing backoff.
    let signedIn = false;
    let lastError: unknown;
    for (let attempt = 1; attempt <= 6 && !signedIn; attempt++) {
      try {
        await page.goto('/sign-in', { waitUntil: 'domcontentloaded', timeout: 120_000 });
        await clerk.signIn({ page, emailAddress: email });
        signedIn = true;
      } catch (err) {
        lastError = err;
        await page.waitForTimeout(attempt * 5000).catch(() => undefined);
      }
    }
    expect(signedIn, `${role} sign-in failed after 6 attempts: ${String(lastError)}`).toBe(true);

    await page.goto(home, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await expect(
      page,
      `${role} should land on its dashboard (${home}); a redirect to /sign-in means the pk/sk pair or ticket redemption failed (UI-015)`,
    ).toHaveURL(new RegExp(home.replace('/', '\\/')), { timeout: 30_000 });

    // Pre-seed cookie consent so the consent modal (z-[9999]) never mounts
    // in the authed audit and covers screenshots/panels. Any stored value
    // suppresses it (CookieConsentModal.tsx getStoredConsent); the shape
    // mirrors storeConsent().
    await page.evaluate(() => {
      localStorage.setItem(
        'aplusmentality_cookie_consent',
        JSON.stringify({ accepted: false, categories: [], date: new Date().toISOString() }),
      );
    }).catch(() => undefined);

    const statePath = path.join(process.cwd(), 'tests', 'e2e', '.auth', `${storage}.json`);
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    await page.context().storageState({ path: statePath });
  });
}
