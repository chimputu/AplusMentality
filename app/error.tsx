'use client';

// Root error boundary — catches errors in the entire app tree
// Logs to Sentry and provides manual recovery options.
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
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 p-6 text-center bg-gray-50 dark:bg-gray-950">
      <AlertTriangle className="h-16 w-16 text-blue-500" />
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Something went wrong</h1>
        <p className="text-gray-600 dark:text-gray-400 max-w-md">
          This page hit an error. You can try again, or head back home.
        </p>
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => unstable_retry()}
          className="inline-flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 transition font-medium"
        >
          <RefreshCw className="h-4 w-4" /> Retry now
        </button>
        <Link
          href="/"
          className="inline-flex items-center gap-2 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 px-6 py-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition font-medium"
        >
          <Home className="h-4 w-4" /> Go home
        </Link>
      </div>
      {error.digest && (
        <p className="text-xs text-gray-500 dark:text-gray-400 font-mono mt-4">
          Reference: {error.digest}
        </p>
      )}
    </div>
  );
}
