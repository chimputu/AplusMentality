import { defaultCache } from '@serwist/next/worker';
import type { PrecacheEntry, RuntimeCaching, SerwistGlobalConfig } from 'serwist';
import { NetworkOnly, Serwist } from 'serwist';
import { shouldNetworkOnlyMaterialRequest } from '@/lib/materials/cache-policy';

// Declare the __SW_MANIFEST variable that Serwist injects at build time
declare global {
    interface WorkerGlobalScope extends SerwistGlobalConfig {
        __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
    }
}

declare const self: WorkerGlobalScope & {
    caches: CacheStorage;
    addEventListener: (type: 'message', listener: (event: { data?: { type?: string }; waitUntil?: (p: Promise<unknown>) => void }) => void) => void;
};

const serwist = new Serwist({
    precacheEntries: self.__SW_MANIFEST,
    skipWaiting: true,
    clientsClaim: true,
    navigationPreload: true,
    runtimeCaching: [
        // SECURITY (M7): Never cache authenticated API or Clerk auth proxy responses
        {
            matcher: ({ url }) =>
                url.pathname.startsWith('/api/') ||
                url.pathname.startsWith('/__clerk') ||
                shouldNetworkOnlyMaterialRequest(url),
            handler: new NetworkOnly(),
        } satisfies RuntimeCaching,
        ...defaultCache,
    ],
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
