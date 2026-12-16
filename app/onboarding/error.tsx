'use client';
import { Button } from '@/components/ui/button';

// Onboarding error boundary — catches errors in the onboarding flow.
// NOTE: no auto-retry loop — a persistent error would retry forever.
import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="min-h-dvh bg-muted dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="text-center max-w-md">
        <AlertTriangle className="h-16 w-16 text-primary mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-foreground mb-2">Something went wrong</h1>
        <p className="text-muted-foreground mb-6">
          Onboarding hit an error. You can try again, or head back home.
        </p>
        <div className="flex gap-3 justify-center">
          <Button variant="default" type="button" onClick={() => unstable_retry()}>
            <RefreshCw className="h-4 w-4" /> Retry now
          </Button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 border border-control-border text-foreground px-6 py-2.5 rounded-lg hover:bg-muted dark:hover:bg-card-hover transition font-medium"
          >
            <Home className="h-4 w-4" /> Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
