'use client';
import { Button } from '@/components/ui/button';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function QuestionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[admin/questions] Server component error:', error.message, error.digest);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
      <AlertTriangle className="w-16 h-16 text-primary mb-4" />
      <h2 className="text-2xl font-bold text-foreground mb-2">
        Could not load questions
      </h2>
      <p className="text-muted-foreground mb-6 max-w-md">
        There was a problem loading the question bank. This is usually temporary — try refreshing the page.
      </p>
      <Button variant="default" onClick={() => reset()}>
        <RefreshCw className="w-4 h-4" />
        Try again
      </Button>
    </div>
  );
}
