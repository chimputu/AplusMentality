"use client";

import { useEffect } from "react";

const SESSION_KEY = "aplus_pwa_splash_shown";
const SPLASH_ELEMENT_ID = "aplus-pwa-splash";

function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === "function") {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: window-controls-overlay)").matches
    );
  }
  return false;
}

/**
 * Coordinates dismissal of the Frame-0 `#aplus-pwa-splash` overlay rendered in
 * `app/layout.tsx`. Because the splash is painted by pure CSS on Frame 0, users
 * see the rounded icon + A+ Mentality + 3 bouncing dots immediately BEFORE any
 * page content loads — zero flash of content before loading.
 */
export function PwaLaunchSplash() {
  useEffect(() => {
    const el = document.getElementById(SPLASH_ELEMENT_ID);
    if (!el) return;

    if (!isStandalonePwa()) {
      el.style.display = "none";
      return;
    }

    let alreadyShown = false;
    try {
      alreadyShown = window.sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      alreadyShown = false;
    }

    if (alreadyShown) {
      el.style.display = "none";
      return;
    }

    // Ensure iOS navigator.standalone (where display-mode media query can miss) also displays it
    el.classList.add("aplus-splash-show");

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const holdMs = prefersReducedMotion ? 200 : 1200;

    let removeTimer: number | undefined;
    const hideTimer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        // sessionStorage may be unavailable in restricted contexts
      }
      el.classList.add("aplus-splash-hide");
      removeTimer = window.setTimeout(() => {
        el.style.display = "none";
      }, 380);
    }, holdMs);

    return () => {
      window.clearTimeout(hideTimer);
      if (removeTimer) window.clearTimeout(removeTimer);
    };
  }, []);

  return null;
}

export default PwaLaunchSplash;
