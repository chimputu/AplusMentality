'use client';
import { Button } from '@/components/ui/button';

// Dashboard error boundary — catches errors within the (dashboard) route group
// NO auto-retry — manual retry only to prevent infinite toggle loops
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
    console.error('[dashboard-error]', error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 p-6 text-center">
      <AlertTriangle className="h-16 w-16 text-primary" />
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-foreground">Something went wrong</h1>
        <p className="text-muted-foreground max-w-md">
          The dashboard failed to load. Please try refreshing the page.
        </p>
      </div>
      <div className="flex gap-3">
        <Button variant="default" type="button" onClick={unstable_retry}>
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
        <Button variant="ghost" type="button" onClick={() => (window.location.href = window.location.pathname)}>
          <Home className="h-4 w-4" /> Reload page
        </Button>
        <Link
          href="/"
          className="inline-flex items-center gap-2 border border-control-border text-foreground px-6 py-2.5 rounded-lg hover:bg-muted transition font-medium"
        >
          <Home className="h-4 w-4" /> Go home
        </Link>
      </div>
      {error.digest && (
        <p className="text-xs text-muted-foreground font-mono mt-4">
          Reference: {error.digest}
        </p>
      )}
    </div>
  );
}
