// app/layout.tsx
import type { Metadata, Viewport } from 'next';
import './globals.css';
// Use local @fontsource/inter instead of next/font/google to avoid build-time
// network dependency on fonts.googleapis.com (unreachable in some environments).
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import { Providers } from './providers';
import { ClerkProvider } from '@clerk/nextjs';
import { clerkProviderAppearance } from '@/lib/clerk/appearance';
import { Toaster } from 'sonner';
import CookieConsentModal from '@/components/CookieConsentModal';

import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: {
    default: 'A+ Mentality',
    template: '%s | A+ Mentality',
  },
  description: 'Learning Management System — courses, quizzes, assignments, past papers, and tutor services for Zambian universities.',
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.ico',
    apple: '/icons/icon-192x192.png',
  },
  openGraph: {
    title: 'A+ Mentality',
    description: 'Learning Management System for Zambian universities.',
    url: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
    siteName: 'A+ Mentality',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'A+ Mentality',
    description: 'Learning Management System for Zambian universities.',
  },
  alternates: {
    canonical: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  },
};

export const viewport: Viewport = {
  themeColor: '#2563eb',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // NOTE: do not call headers() here — it opts every route out of static
  // generation. Pages that need the CSP nonce (e.g. home JSON-LD) read it themselves.

  const content = (
    <html lang="en" suppressHydrationWarning className="font-inter">
      <body className="font-sans antialiased bg-white dark:bg-background text-foreground">
        {/* Frame-0 PWA launch splash: shown immediately via CSS in standalone mode */}
        <div id="aplus-pwa-splash" role="status" aria-label="Loading A+ Mentality">
          <div className="aplus-splash-icon-wrap" aria-hidden="true">
            <span className="aplus-splash-ring" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192x192.png"
              alt=""
              width={96}
              height={96}
              className="aplus-splash-icon"
              decoding="sync"
              fetchPriority="high"
            />
          </div>
          <div className="aplus-splash-wordmark" aria-hidden="true">
            A<span className="aplus-splash-plus">+</span> Mentality
          </div>
          <div className="aplus-splash-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 z-[100] bg-primary text-white px-4 py-2 rounded-md text-sm font-medium"
        >
          Skip to main content
        </a>
        <Providers>
          <div id="main-content">{children}</div>
          <Toaster />
          <CookieConsentModal />
          <Analytics />
          <SpeedInsights />
        </Providers>
      </body>
    </html>
  );

  if (process.env.NODE_ENV === 'development' && process.env.MATERIALS_E2E === '1') return content;

  return (
    <ClerkProvider
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      appearance={clerkProviderAppearance}
      localization={{
        signIn: {
          start: {
            title: 'Sign in to A+ Mentality',
          },
        },
      }}
    >
      {content}
    </ClerkProvider>
  );
}