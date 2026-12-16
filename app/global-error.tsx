'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <div className="min-h-dvh flex items-center justify-center bg-background p-4">
          <div className="text-center max-w-md">
            <div className="flex justify-center mb-6">
              <div className="w-24 h-24 bg-destructive/10 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-12 h-12 text-destructive" />
              </div>
            </div>
            <h1 className="text-6xl font-bold text-foreground mb-2">
              500
            </h1>
            <h2 className="text-2xl font-semibold text-foreground mb-4">
              Something Went Wrong
            </h2>
            <p className="text-muted-foreground mb-8 text-lg">
              An unexpected error occurred. Please try refreshing the page.
            </p>
            {error.digest && (
              <p className="text-xs text-muted-foreground mb-6 font-mono break-all">
                Error: {error.digest}
              </p>
            )}
            <Button size="lg" onClick={() => reset()} className="shadow-lg shadow-primary/20">
              <RefreshCw />
              Try Again
            </Button>
          </div>
        </div>
      </body>
    </html>
  );
}
