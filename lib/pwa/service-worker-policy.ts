// Service-worker policy helpers shared by app/sw.ts and unit tests.
//
// Map tiles (Leaflet <img> requests) must bypass the service worker:
// Serwist's defaultCache has no tile-sized cache (the cross-origin
// NetworkFirst fallback holds only 32 entries) and its
// fetchAndCachePut() clones the opaque no-CORS tile response, which
// rejects in Firefox and surfaces as
// "Failed to load … A ServiceWorker passed a promise to
// FetchEvent.respondWith() that rejected with 'Error: no-response'".
// Bypassing at the fetch-event level lets the browser fetch tiles
// directly, with no SW interception at all.
//
// Hosts mirror the tile sources allowed by the CSP img-src directive
// in next.config.ts / proxy.ts.
const MAP_TILE_HOST_SUFFIXES = [
  '.basemaps.cartocdn.com',
  '.tile.openstreetmap.org',
  '.arcgisonline.com',
] as const;

const MAP_TILE_HOSTS = new Set([
  'basemaps.cartocdn.com',
  'tile.openstreetmap.org',
  'server.arcgisonline.com',
]);

export function isMapTileUrl(url: URL): boolean {
  const hostname = url.hostname.toLowerCase();
  return (
    MAP_TILE_HOSTS.has(hostname) ||
    MAP_TILE_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  );
}
