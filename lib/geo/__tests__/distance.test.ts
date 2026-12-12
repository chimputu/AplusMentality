import { describe, expect, it } from 'vitest';
import {
  formatDistanceKm,
  formatDriveDuration,
  haversineKm,
} from '../distance';

const LUSAKA = { lat: -15.3948, lng: 28.3315 };
const KITWE = { lat: -12.8047, lng: 28.2398 };
const KABWE = { lat: -14.293, lng: 28.556 };

describe('haversineKm', () => {
  it('is 0 for identical points', () => {
    expect(haversineKm(LUSAKA, LUSAKA)).toBeCloseTo(0, 5);
  });

  it('computes Lusaka–Kitwe at roughly 290 km', () => {
    expect(haversineKm(LUSAKA, KITWE)).toBeGreaterThan(280);
    expect(haversineKm(LUSAKA, KITWE)).toBeLessThan(300);
  });

  it('is symmetric and roughly 130 km Lusaka–Kabwe', () => {
    const ab = haversineKm(LUSAKA, KABWE);
    const ba = haversineKm(KABWE, LUSAKA);
    expect(ab).toBeCloseTo(ba, 5);
    expect(ab).toBeGreaterThan(120);
    expect(ab).toBeLessThan(145);
  });
});

describe('formatDistanceKm', () => {
  it('uses metres under 1 km', () => {
    expect(formatDistanceKm(0)).toBe('0 m away');
    expect(formatDistanceKm(0.85)).toBe('850 m away');
    expect(formatDistanceKm(0.999)).toBe('999 m away');
  });

  it('uses one-decimal km under 100 km', () => {
    expect(formatDistanceKm(1)).toBe('1.0 km away');
    expect(formatDistanceKm(14.24)).toBe('14.2 km away');
    expect(formatDistanceKm(99.95)).toBe('100.0 km away');
  });

  it('rounds whole km at 100 km and above', () => {
    expect(formatDistanceKm(100)).toBe('100 km away');
    expect(formatDistanceKm(142.4)).toBe('142 km away');
  });
});

describe('formatDriveDuration', () => {
  it('formats minutes', () => {
    expect(formatDriveDuration(25 * 60)).toBe('~25 min drive');
    expect(formatDriveDuration(20)).toBe('~1 min drive');
  });

  it('formats hours and minutes', () => {
    expect(formatDriveDuration(65 * 60)).toBe('~1h 5m drive');
    expect(formatDriveDuration(120 * 60)).toBe('~2h drive');
  });
});
