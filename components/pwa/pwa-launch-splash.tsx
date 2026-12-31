"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { AnimatePresence } from "motion/react";
import { BrandLoadingAnimation } from "@/components/ui/brand-loading-animation";

const SESSION_KEY = "aplus_pwa_splash_shown";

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

function getShouldShowClientSnapshot(): boolean {
  if (!isStandalonePwa()) return false;
  try {
    return window.sessionStorage.getItem(SESSION_KEY) !== "1";
  } catch {
    return true;
  }
}

const emptySubscribe = () => () => {};

/**
 * Displays the branded A+ Mentality launch splash once per session when the
 * app is opened as an installed PWA (standalone / window-controls-overlay).
 * Regular browser visits and post-login redirects are never blocked.
 */
export function PwaLaunchSplash() {
  const shouldShow = useSyncExternalStore(
    emptySubscribe,
    getShouldShowClientSnapshot,
    () => false,
  );
  const [dismissed, setDismissed] = useState(false);

  const handleComplete = useCallback(() => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // sessionStorage may be unavailable in restricted contexts
    }
    setDismissed(true);
  }, []);

  return (
    <AnimatePresence>
      {shouldShow && !dismissed && <BrandLoadingAnimation onComplete={handleComplete} />}
    </AnimatePresence>
  );
}

export default PwaLaunchSplash;
