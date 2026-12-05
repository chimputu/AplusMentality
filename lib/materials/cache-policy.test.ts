import { describe, expect, it } from 'vitest';
import { shouldNetworkOnlyMaterialRequest } from './cache-policy';

describe('material service-worker cache policy', () => {
  it('bypasses runtime caching for library pages and APIs', () => {
    expect(shouldNetworkOnlyMaterialRequest(new URL('https://example.test/materials'))).toBe(true);
    expect(shouldNetworkOnlyMaterialRequest(new URL('https://example.test/materials/item-1'))).toBe(true);
    expect(shouldNetworkOnlyMaterialRequest(new URL('https://example.test/api/materials/item-1/download'))).toBe(true);
    expect(shouldNetworkOnlyMaterialRequest(new URL('https://example.test/api/search?q=notes'))).toBe(true);
  });

  it('bypasses runtime caching for signed file URLs but not static assets', () => {
    expect(shouldNetworkOnlyMaterialRequest(new URL('https://files.example.test/object?X-Amz-Signature=signed'))).toBe(true);
    expect(shouldNetworkOnlyMaterialRequest(new URL('https://example.test/_next/static/app.js'))).toBe(false);
  });
});