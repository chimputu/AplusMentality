import Link from 'next/link';
import { AlertTriangle, ArrowLeft } from 'lucide-react';

export default function JoinNotFound() {
  return (
    <div className="min-h-dvh bg-muted dark:bg-card flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        <div className="bg-card rounded-2xl shadow-sm border border-border p-8">
          <div className="w-16 h-16 bg-destructive/10 dark:bg-destructive/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertTriangle className="w-8 h-8 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-3">
            Invalid University Link
          </h1>
          <p className="text-muted-foreground mb-6">
            This join link is expired, incorrect, or the university has not set up a join link yet. Please ask your university admin for the correct link.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary hover:bg-primary-hover text-white font-medium rounded-xl transition-colors min-h-11"
          >
            <ArrowLeft className="w-4 h-4" />
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
