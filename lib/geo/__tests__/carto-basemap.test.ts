import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CARTO_ATTRIBUTION,
  CARTO_TILE_MAX_NATIVE_ZOOM,
  CARTO_TILE_MAX_ZOOM,
  CARTO_TILE_MIN_ZOOM,
  CARTO_VOYAGER_LABELS_STYLE,
  CARTO_VOYAGER_STYLE,
  getCartoTileUrl,
  warnIfCartoApiKeyMissing,
} from '../carto-basemap';

describe('CARTO basemap config', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('builds the Voyager raster URL with {r} retina placeholder and key', () => {
    expect(getCartoTileUrl(CARTO_VOYAGER_STYLE, 'test-key')).toBe(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=test-key',
    );
    expect(getCartoTileUrl(CARTO_VOYAGER_LABELS_STYLE, 'test-key')).toBe(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png?key=test-key',
    );
  });

  it('omits the key query param when no API key is configured', () => {
    expect(getCartoTileUrl(CARTO_VOYAGER_STYLE, undefined)).toBe(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    );
  });

  it('reads the API key from NEXT_PUBLIC_CARTO_API_KEY by default', () => {
    vi.stubEnv('NEXT_PUBLIC_CARTO_API_KEY', 'env-key');
    expect(getCartoTileUrl(CARTO_VOYAGER_STYLE)).toContain('?key=env-key');
  });

  it('keeps CARTO + OpenStreetMap attribution visible', () => {
    expect(CARTO_ATTRIBUTION).toContain('https://www.openstreetmap.org/copyright');
    expect(CARTO_ATTRIBUTION).toContain('>OpenStreetMap<');
    expect(CARTO_ATTRIBUTION).toContain('https://carto.com/attributions');
    expect(CARTO_ATTRIBUTION).toContain('>CARTO<');
  });

  it('caps native CARTO raster zoom at 18 while allowing map zoom to 20', () => {
    expect(CARTO_TILE_MIN_ZOOM).toBe(0);
    expect(CARTO_TILE_MAX_ZOOM).toBe(20);
    expect(CARTO_TILE_MAX_NATIVE_ZOOM).toBe(18);
  });

  it('warns in development when the API key is missing, and stays quiet otherwise', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('NODE_ENV', 'development');

    expect(warnIfCartoApiKeyMissing('some-key')).toBe(false);
    expect(warn).not.toHaveBeenCalled();

    expect(warnIfCartoApiKeyMissing(undefined)).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('NEXT_PUBLIC_CARTO_API_KEY');

    // Only warns once.
    expect(warnIfCartoApiKeyMissing(undefined)).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
