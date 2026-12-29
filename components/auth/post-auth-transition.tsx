"use client";

import { useEffect } from "react";

/**
 * Post-auth splash loading screen removed per user request so users land
 * straight in their dashboard without waiting for an animation overlay.
 * Still strips any legacy `?welcome=1` query flag from the URL.
 */
export function PostAuthTransition({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("welcome") === "1") {
        params.delete("welcome");
        const query = params.toString();
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
        );
      }
    } catch {
      // Ignore URL access errors
    }
  }, []);

  return <>{children}</>;
}

export default PostAuthTransition;
