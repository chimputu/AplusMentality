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

declare const self: WorkerGlobalScope;

const serwist = new Serwist({
    precacheEntries: self.__SW_MANIFEST,
    skipWaiting: true,
    clientsClaim: true,
    navigationPreload: true,
    runtimeCaching: [
        {
            matcher: ({ url }) => shouldNetworkOnlyMaterialRequest(url),
            handler: new NetworkOnly(),
        } satisfies RuntimeCaching,
        ...defaultCache,
    ],
});

serwist.addEventListeners();
