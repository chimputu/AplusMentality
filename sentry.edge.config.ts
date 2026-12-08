// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// Note that this config is unrelated to any edge runtime and is also required when running locally.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { scrubSentryEvent } from '@/lib/security/sentry-scrub';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryEvent,

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1,

  dataCollection: {
    userInfo: false,
    httpBodies: [],
  },
});
