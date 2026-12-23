"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSession } from "@clerk/nextjs";
import { AnimatePresence } from "motion/react";
import { BrandLoadingAnimation } from "@/components/ui/brand-loading-animation";

/**
 * Plays the full BrandLoadingAnimation splash exactly once per Clerk
 * authentication session, right after sign-in/sign-up lands in the dashboard
 * shell (DashboardLayout wraps its children with this). Subsequent in-app
 * navigation does not replay it:
 *
 * - A `?welcome=1` query flag (e.g. from /onboarding redirects or Clerk
 *   afterSignIn/afterSignUp URLs) triggers the splash synchronously before
 *   paint — without waiting for Clerk's `useSession()` to finish loading —
 *   and is stripped from the URL.
 * - The splash is keyed to the Clerk `sessionId` in sessionStorage, so a new
 *   sign-in (new session id) replays it, but the same session never does —
 *   including across sidebar navigations, where the layout stays mounted.
 * - Uses `useLayoutEffect` on the client so the overlay mounts before the
 *   browser paints the underlying dashboard, eliminating the delayed pop-in.
 *
 * Children always render underneath; the overlay exits via AnimatePresence
 * (fade + gentle scale) when the animation completes. A 4s failsafe timer
 * guarantees the overlay can never block the dashboard permanently.
 */

const STORAGE_KEY = "aplus:post-auth-splash-session";
const FAILSAFE_MS = 4000;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function PostAuthTransition({ children }: { children: React.ReactNode }) {
  const { session, isLoaded } = useSession();
  const sessionId = session?.id;
  const [showSplash, setShowSplash] = useState(false);
  const startedRef = useRef(false);
  const recordedSessionRef = useRef(false);
  const failsafeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hideSplash = useCallback(() => {
    setShowSplash(false);
    if (failsafeRef.current) {
      clearTimeout(failsafeRef.current);
      failsafeRef.current = null;
    }
  }, []);

  const recordSession = useCallback((id: string) => {
    if (recordedSessionRef.current) return;
    recordedSessionRef.current = true;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Private mode etc. — the ref guard still prevents replay within this mount
    }
  }, []);

  useIsomorphicLayoutEffect(() => {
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

    // If ?welcome=1 is present, launch the splash immediately before paint
    // without waiting for Clerk's useSession() to resolve.
    if (welcomeFlag && !startedRef.current) {
      startedRef.current = true;
      if (sessionId) recordSession(sessionId);
      setShowSplash(true);
      failsafeRef.current = setTimeout(hideSplash, FAILSAFE_MS);
      return;
    }

    if (!isLoaded || !sessionId) return;

    // If the splash was already started by ?welcome=1 before Clerk loaded,
    // record the session id now so subsequent refreshes won't replay it.
    if (startedRef.current) {
      recordSession(sessionId);
      return;
    }

    let seen: string | null = null;
    try {
      seen = window.sessionStorage.getItem(STORAGE_KEY);
    } catch {
      seen = null;
    }

    if (seen === sessionId) {
      startedRef.current = true;
      return;
    }

    startedRef.current = true;
    recordSession(sessionId);
    setShowSplash(true);
    failsafeRef.current = setTimeout(hideSplash, FAILSAFE_MS);
  }, [isLoaded, sessionId, hideSplash, recordSession]);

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
