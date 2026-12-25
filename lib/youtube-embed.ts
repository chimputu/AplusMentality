'use client';

import { useSyncExternalStore } from 'react';

const EMPTY_SUBSCRIBE = () => () => {};

/**
 * YouTube embeds loaded without an `origin` query param stall on a black
 * player (Error 153 / readyState 0) — verified against the course-video
 * modal: same embed URL plays (readyState 4) once `origin` is present.
 * `appendOriginParam` is for client-mounted players (window exists);
 * `useWindowOrigin` is for server-rendered client components, where the
 * origin is read via `useSyncExternalStore` to avoid hydration mismatches
 * and extra effect-driven re-renders.
 */
export function appendOriginParam(src: string): string {
  if (typeof window === 'undefined') return src;
  try {
    const url = new URL(src);
    url.searchParams.set('origin', window.location.origin);
    return url.toString();
  } catch {
    return src;
  }
}

export function useWindowOrigin(): string {
  return useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => window.location.origin,
    () => '',
  );
}

export function youtubeSrcWithOrigin(baseSrc: string, origin: string): string {
  if (!origin) return baseSrc;
  try {
    const url = new URL(baseSrc);
    url.searchParams.set('origin', origin);
    return url.toString();
  } catch {
    return `${baseSrc}${baseSrc.includes('?') ? '&' : '?'}origin=${encodeURIComponent(origin)}`;
  }
}
