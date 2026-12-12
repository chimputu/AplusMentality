// CARTO Basemaps (Raster/PNG) configuration for the universities map.
//
// The API key is read from NEXT_PUBLIC_CARTO_API_KEY (.env.local locally,
// Vercel environment variables in production) — never hardcode it in source.
// Without a key CARTO serves watermarked "API key required" tiles, so in
// development we warn loudly when the variable is missing.

export const CARTO_VOYAGER_STYLE = 'rastertiles/voyager';
export const CARTO_VOYAGER_LABELS_STYLE = 'rastertiles/voyager_only_labels';
export const CARTO_TILE_SUBDOMAINS = 'abcd';
export const CARTO_TILE_MIN_ZOOM = 0;
export const CARTO_TILE_MAX_ZOOM = 20;

/**
 * CARTO raster tiles are only served up to zoom 18 (z19+ returns 403).
 * Leaflet's maxNativeZoom makes it upscale z18 tiles for z19/z20 instead
 * of requesting tiles that do not exist.
 */
export const CARTO_TILE_MAX_NATIVE_ZOOM = 18;

export const CARTO_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

export function getCartoTileUrl(
  style: string,
  apiKey: string | undefined = process.env.NEXT_PUBLIC_CARTO_API_KEY,
): string {
  const base = `https://{s}.basemaps.cartocdn.com/${style}/{z}/{x}/{y}{r}.png`;
  return apiKey ? `${base}?key=${apiKey}` : base;
}

let warnedMissingKey = false;

/**
 * Logs a clear warning once (development only) when the CARTO API key is
 * missing. Returns true when the warning was emitted.
 */
export function warnIfCartoApiKeyMissing(
  apiKey: string | undefined = process.env.NEXT_PUBLIC_CARTO_API_KEY,
): boolean {
  if (process.env.NODE_ENV !== 'development' || apiKey || warnedMissingKey) {
    return false;
  }
  warnedMissingKey = true;
  console.warn(
    '[carto-basemap] NEXT_PUBLIC_CARTO_API_KEY is not set — CARTO tiles will show the "API key required" watermark. ' +
      'Add NEXT_PUBLIC_CARTO_API_KEY to .env.local locally (see .env.example) or to the Vercel environment variables in production.',
  );
  return true;
}
