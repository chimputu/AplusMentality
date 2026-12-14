/** @type {import('next').NextConfig} */
import type { NextConfig } from 'next';

// Sentry build-time config — wraps nextConfig with source map upload and instrumentation
import { withSentryConfig } from '@sentry/nextjs/config';
// Serwist PWA — replaces next-pwa (incompatible with Next.js 16)
import withSerwistInit from '@serwist/next';
const withSerwist = withSerwistInit({
  swSrc: 'app/sw.ts',
  swDest: 'public/sw.js',
  disable: process.env.NODE_ENV !== 'production',
});

const nextConfig: NextConfig = {
  // Playwright/e2e runs the dev server at http://127.0.0.1:31847. Without
  // this, Next blocks its own dev resources (HMR/react-refresh) for the
  // 127.0.0.1 origin and client hydration silently never runs in dev e2e
  // (effects/fetches never fire) — see docs/ui-audit.md UI-014.
  allowedDevOrigins: ['127.0.0.1'],
  experimental: {
    serverActions: {
      bodySizeLimit: '6mb',
    },
    optimizePackageImports: ['motion', 'recharts', 'lucide-react'],
  },
  // ✅ Silence the Turbopack warning
  turbopack: {},
  // ✅ Security headers including Content-Security-Policy and CORS for manifest
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          // Baseline CSP (strict nonce policy is emitted in Report-Only via proxy.ts
          // for browser verification before replacing this header).
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "manifest-src 'self'",
              "img-src 'self' https://res.cloudinary.com https://img.clerk.com https://*.r2.cloudflarestorage.com https://images.unsplash.com https://img.youtube.com https://covers.openlibrary.org https://encrypted-tbn0.gstatic.com https://*.tile.openstreetmap.org https://server.arcgisonline.com https://*.basemaps.cartocdn.com data: blob:",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://clerk.com https://*.clerk.accounts.dev https://cdn.protect.clerk.com https://challenges.cloudflare.com https://js.sentry-cdn.com https://browser.sentry-cdn.com https://va.vercel-scripts.com",
              "style-src 'self' 'unsafe-inline'",
              "font-src 'self' data:",
              "media-src 'self' https://res.cloudinary.com https://*.r2.cloudflarestorage.com https://www.youtube.com https://youtube.com blob:",
              "connect-src 'self' https://clerk.com https://*.clerk.com https://*.clerk.accounts.dev https://clerk-telemetry.com https://cdn.protect.clerk.com https://challenges.cloudflare.com https://api.cloudinary.com https://*.r2.cloudflarestorage.com https://*.sentry.io https://*.ingest.sentry.io https://docs.google.com https://vitals.vercel-insights.com https://router.project-osrm.org",
              "frame-src 'self' https://*.clerk.accounts.dev https://challenges.cloudflare.com https://www.youtube.com https://youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://docs.google.com",
              "worker-src 'self' blob:",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'self'",
            ].join('; '),
          },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
        ],
      },
      // Android APK downloads: correct MIME type + attachment disposition.
      {
        source: '/downloads/:path*',
        headers: [
          { key: 'Content-Type', value: 'application/vnd.android.package-archive' },
          { key: 'Content-Disposition', value: 'attachment; filename="A-Plus-Mentality.apk"' },
        ],
      },
      // ✅ CORS headers for manifest.json — fixes PWA installation errors
      {
        source: '/manifest.json',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      // ✅ CORS headers for site.webmanifest (fallback name)
      {
        source: '/site.webmanifest',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      // ✅ Digital Asset Links for TWA (Trusted Web Activity)
      {
        source: '/.well-known/assetlinks.json',
        headers: [
          { key: 'Content-Type', value: 'application/json' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ];
  },
  // ✅ Allow external images (required for Unsplash & Google thumbnails)
  // Vercel supports Edge image optimization — enable AVIF/WebP for smaller payloads
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 85],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'img.clerk.com',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',    // For all Unsplash images
      },
      {
        protocol: 'https',
        hostname: 'encrypted-tbn0.gstatic.com', // For the Mulungushi logo
      },
      {
        protocol: 'https',
        hostname: 'img.youtube.com', // For YouTube video thumbnails
      },
    ],
  },
};

// Wrap with Serwist for PWA, then with Sentry for source map upload
export default withSentryConfig(withSerwist(nextConfig), {
  webpack: {
    autoInstrumentServerFunctions: true,
    autoInstrumentAppDirectory: true,
    autoInstrumentMiddleware: true,
  },
  sourcemaps: {
    disable: true,
  },
});