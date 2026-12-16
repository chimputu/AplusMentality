import Link from 'next/link';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';

const ROLE_TO_DASHBOARD: Record<string, string> = {
  ADMIN: '/admin',
  'SUPER_ADMIN': '/admin',
  LECTURER: '/student',
  STUDENT: '/student',
  TUTOR: '/tutor',
};

export default async function NotFound() {
  let dashboardUrl = '/';

  try {
    const { userId } = await auth();
    if (userId) {
      const user = await prisma.user.findUnique({
        where: { clerkId: userId },
        select: { role: true },
      });
      if (user) {
        dashboardUrl = ROLE_TO_DASHBOARD[user.role] || '/';
      }
    }
  } catch {
    // Fall back to unauthenticated UI on DB error
  }

  const isAuthenticated = dashboardUrl !== '/';

  return (
    <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <div className="text-center max-w-md px-4 py-6">
        <div className="flex justify-center mb-6">
          <div className="w-24 h-24 bg-info-bg dark:bg-info-bg rounded-full flex items-center justify-center">
            <AlertTriangle className="w-12 h-12 text-primary dark:text-primary" />
          </div>
        </div>
        <h1 className="text-6xl font-bold text-foreground mb-2">
          404
        </h1>
        <h2 className="text-2xl font-semibold text-foreground mb-4">
          Page Not Found
        </h2>
        <p className="text-muted-foreground mb-8 text-lg">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {isAuthenticated ? (
            <Link
              href={dashboardUrl}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 h-12 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-hover transition shadow-lg shadow-primary/20"
            >
              <ArrowLeft className="w-4 h-4" />
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 h-12 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-hover transition shadow-lg shadow-primary/20"
              >
                <ArrowLeft className="w-4 h-4" />
                Go Home
              </Link>
              <Link
                href="/sign-in"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 h-12 text-sm font-medium bg-card text-foreground rounded-control border border-control-border hover:bg-muted dark:hover:bg-card-hover transition"
              >
                Sign In
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
