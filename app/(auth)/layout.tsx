import type { ReactNode } from 'react';
import { AuthGlassShell } from '@/components/auth/auth-glass-shell';

/**
 * Shared split-screen shell for /sign-in and /sign-up. Living in this route
 * group layout (rather than in each page) keeps the shell mounted across
 * Sign In <-> Register navigation, so the animated pill toggle glides and
 * the form cross-slides instead of remounting.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthGlassShell>{children}</AuthGlassShell>;
}
