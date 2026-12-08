// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { scrubSentryEvent } from '@/lib/security/sentry-scrub';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryEvent,
  ignoreErrors: [
    'Non-Error promise rejection captured',
    'Script error.',
    'ResizeObserver loop limit exceeded',
  ],
  denyUrls: [
    /extensions\//i,
    /chrome\.com\/.*/i,
    /github\.com\/.*/i,
  ],
  integrations: [Sentry.browserTracingIntegration()],

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1,

  dataCollection: {
    userInfo: false,
    httpBodies: [],
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
