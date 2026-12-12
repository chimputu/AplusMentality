"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@clerk/nextjs";
import { AnimatePresence } from "motion/react";
import { BrandLoadingAnimation } from "@/components/ui/brand-loading-animation";

/**
 * Plays the full BrandLoadingAnimation splash exactly once per Clerk
 * authentication session, right after sign-in/sign-up lands in the dashboard
 * shell (DashboardLayout wraps its children with this). Subsequent in-app
 * navigation does not replay it:
 *
 * - The splash is keyed to the Clerk `sessionId` in sessionStorage, so a new
 *   sign-in (new session id) replays it, but the same session never does —
 *   including across sidebar navigations, where the layout stays mounted.
 * - A `?welcome=1` query flag (e.g. from Clerk afterSignIn/afterSignUp URLs)
 *   also forces one play and is stripped from the URL.
 *
 * Children always render underneath; the overlay exits via AnimatePresence
 * (fade + gentle scale) when the animation completes. A 4s failsafe timer
 * guarantees the overlay can never block the dashboard permanently.
 */

const STORAGE_KEY = "aplus:post-auth-splash-session";
const FAILSAFE_MS = 4000;

export function PostAuthTransition({ children }: { children: React.ReactNode }) {
  const { session, isLoaded } = useSession();
  const sessionId = session?.id;
  const [showSplash, setShowSplash] = useState(false);
  const startedRef = useRef(false);
  const failsafeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideSplash = useCallback(() => {
    setShowSplash(false);
    if (failsafeRef.current) {
      clearTimeout(failsafeRef.current);
      failsafeRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isLoaded || startedRef.current) return;

    let welcomeFlag = false;
    try {
      const params = new URLSearchParams(window.location.search);
      welcomeFlag = params.get("welcome") === "1";
      if (welcomeFlag) {
        params.delete("welcome");
        const query = params.toString();
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
        );
      }
    } catch {
      // storage/URL access unavailable — fall through to the session check
    }

    if (!sessionId) return;

    let seen: string | null = null;
    try {
      seen = window.sessionStorage.getItem(STORAGE_KEY);
    } catch {
      seen = null;
    }

    if (!welcomeFlag && seen === sessionId) {
      startedRef.current = true;
      return;
    }

    startedRef.current = true;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, sessionId);
    } catch {
      // Private mode etc. — the ref guard still prevents replay within this mount
    }
    setShowSplash(true);
    failsafeRef.current = setTimeout(hideSplash, FAILSAFE_MS);
  }, [isLoaded, sessionId, hideSplash]);

  useEffect(
    () => () => {
      if (failsafeRef.current) clearTimeout(failsafeRef.current);
    },
    [],
  );

  return (
    <>
      {children}
      <AnimatePresence>
        {showSplash && (
          <BrandLoadingAnimation key="post-auth-splash" onComplete={hideSplash} />
        )}
      </AnimatePresence>
    </>
  );
}

export default PostAuthTransition;
