'use client';

// Root error boundary — catches errors in the entire app tree
// Logs to Sentry and provides manual recovery options.
// NOTE: no auto-retry loop — a persistent error would retry forever.
import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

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
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center bg-background">
      <AlertTriangle className="h-16 w-16 text-primary" />
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-foreground">Something went wrong</h1>
        <p className="text-muted-foreground max-w-md">
          This page hit an error. You can try again, or head back home.
        </p>
      </div>
      <div className="flex gap-3">
        <Button type="button" size="lg" onClick={() => unstable_retry()}>
          <RefreshCw /> Retry now
        </Button>
        <Link href="/" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>
          <Home /> Go home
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
