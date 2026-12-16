import { clerkSetup } from '@clerk/testing/playwright';
import { config as loadDotenv } from 'dotenv';

/**
 * Playwright global setup for the AUTHENTICATED suite (E2E_AUTHD=1 only,
 * wired via `globalSetup` in playwright.config.ts).
 *
 * Loads .env.test (e2e credentials) then .env.local (Clerk keys), then
 * fetches a Clerk testing token with the secret key. If the publishable
 * and secret keys belong to different Clerk instances this throws — that
 * failure is the ui-audit UI-015 pk/sk pairing check.
 */
export default async function globalSetup(): Promise<void> {
  loadDotenv({ path: '.env.test', quiet: true });
  loadDotenv({ path: '.env.local', quiet: true });
  loadDotenv({ quiet: true });
  // Clerk API connect timeouts are flaky on some networks (observed
  // ConnectTimeoutError / ENOTFOUND to api.clerk.com); retry the
  // testing-token fetch before giving up.
  let lastError: unknown;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      await clerkSetup();
      return;
    } catch (err) {
      lastError = err;
      await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
    }
  }
  throw lastError;
}
