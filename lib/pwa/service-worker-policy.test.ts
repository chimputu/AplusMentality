import { describe, expect, it } from 'vitest';
import { isMapTileUrl } from './service-worker-policy';

describe('map-tile service-worker bypass policy', () => {
  it('bypasses CARTO Voyager street and label tiles on every subdomain', () => {
    for (const sub of ['a', 'b', 'c', 'd']) {
      expect(
        isMapTileUrl(
          new URL(
            `https://${sub}.basemaps.cartocdn.com/rastertiles/voyager/6/35/33@2x.png?key=test-key`,
          ),
        ),
      ).toBe(true);
      expect(
        isMapTileUrl(
          new URL(
            `https://${sub}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/6/35/33@2x.png?key=test-key`,
          ),
        ),
      ).toBe(true);
    }
  });

  it('bypasses Esri satellite and OpenStreetMap tiles', () => {
    expect(
      isMapTileUrl(
        new URL(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/6/33/35',
        ),
      ),
    ).toBe(true);
    expect(
      isMapTileUrl(new URL('https://a.tile.openstreetmap.org/6/35/33.png')),
    ).toBe(true);
  });

  it('does not bypass same-origin images or unrelated hosts', () => {
    expect(
      isMapTileUrl(
        new URL('https://aplus-mentality.vercel.app/_next/image?url=%2Fphotos%2Fbio111.png&w=384&q=75'),
      ),
    ).toBe(false);
    expect(isMapTileUrl(new URL('https://example.test/photos/bio111.png'))).toBe(false);
    expect(
      isMapTileUrl(
        new URL('https://basemaps.cartocdn.com.evil.example/rastertiles/voyager/6/35/33.png'),
      ),
    ).toBe(false);
    expect(
      isMapTileUrl(new URL('https://evilbasemaps.cartocdn.com.attacker.example/6/35/33.png')),
    ).toBe(false);
  });
});
