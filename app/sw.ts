import { defaultCache } from '@serwist/next/worker';
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from 'serwist';
import { NetworkOnly, Serwist } from 'serwist';
import { shouldNetworkOnlyMaterialRequest } from '@/lib/materials/cache-policy';
import { isMapTileUrl } from '@/lib/pwa/service-worker-policy';

// Declare the __SW_MANIFEST variable that Serwist injects at build time
declare global {
    interface WorkerGlobalScope extends SerwistGlobalConfig {
        __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
    }
}

declare const self: WorkerGlobalScope & {
    caches: CacheStorage;
    addEventListener: {
        (type: 'message', listener: (event: { data?: { type?: string }; waitUntil?: (p: Promise<unknown>) => void }) => void): void;
        (type: 'fetch', listener: (event: { request: Request; stopImmediatePropagation: () => void }) => void): void;
    };
};

const serwist = new Serwist({
    precacheEntries: self.__SW_MANIFEST,
    skipWaiting: true,
    clientsClaim: true,
    navigationPreload: true,
    runtimeCaching: [
        // SECURITY (M7): Never cache authenticated API or Clerk auth proxy responses.
        // Also never cache authenticated dashboard HTML/RSC: the defaultCache
        // NetworkFirst entries (24h) would otherwise serve the previous user's
        // pages on a shared device after sign-out (offline / network timeout).
        {
            matcher: ({ url }) => {
                const p = url.pathname;
                return (
                    p.startsWith('/api/') ||
                    p.startsWith('/__clerk') ||
                    shouldNetworkOnlyMaterialRequest(url) ||
                    p.startsWith('/admin') ||
                    p.startsWith('/student') ||
                    p.startsWith('/tutor') ||
                    p.startsWith('/lecturer') ||
                    p.startsWith('/onboarding') ||
                    p.startsWith('/dashboard') ||
                    p.startsWith('/apply-as-tutor') ||
                    p === '/materials/contribute' ||
                    p === '/materials/my-uploads'
                );
            },
            handler: new NetworkOnly(),
        } satisfies RuntimeCaching,
        ...defaultCache,
    ],
});

// Map tiles bypass the service worker entirely. This listener MUST be
// registered before Serwist's fetch handler (Serwist documents adding
// your own listeners before calling addEventListeners()): responding
// via the defaultCache cross-origin NetworkFirst rule makes
// fetchAndCachePut() clone/cache opaque no-CORS tile responses, which
// rejects in Firefox as "Error: no-response" and leaves tiles broken.
// stopImmediatePropagation() keeps Serwist from handling tile requests
// at all, so the browser fetches them directly. See
// lib/pwa/service-worker-policy.ts.
self.addEventListener('fetch', (event) => {
    try {
        if (isMapTileUrl(new URL(event.request.url))) {
            event.stopImmediatePropagation();
        }
    } catch {
        // Non-parseable request URL: let Serwist handle it as before.
    }
});

serwist.addEventListeners();

// SECURITY (M7): Allow client to purge all runtime caches on sign-out
self.addEventListener('message', (event) => {
    if (event.data?.type === 'CLEAR_CACHES') {
        const clearPromise = self.caches.keys().then((keys) =>
            Promise.all(keys.map((key) => self.caches.delete(key)))
        );
        event.waitUntil?.(clearPromise);
    }
});
