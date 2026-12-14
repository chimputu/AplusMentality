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
  await clerkSetup();
}
