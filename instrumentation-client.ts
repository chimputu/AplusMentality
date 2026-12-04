// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { scrubSentryEvent } from '@/lib/security/sentry-scrub';

Sentry.init({
  dsn: "https://93dd68e98728f8986b5942f36c813441@o4512270513274880.ingest.de.sentry.io/4512270534508624",
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryEvent,

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1,

  dataCollection: {
    userInfo: false,
    httpBodies: [],
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
