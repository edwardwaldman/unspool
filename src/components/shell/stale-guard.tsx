"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { recheckSession } from "../auth/use-session";

/** Away longer than this: the page refreshes what it shows when it comes back. */
const STALE_MS = 30 * 60e3;
const RELOADED = "unspool:chunk-reload";

/**
 * Back on a tab left open for hours or days. The page it shows is old: the login may have ended, plans and reels
 * changed, links expired, and the site may have been updated since (its old code files are gone, so the next
 * screen it opens fails to load). This refreshes it on return, and reloads once if a code file fails to load.
 */
export function StaleGuard() {
  const router = useRouter();
  useEffect(() => {
    let hiddenAt = document.hidden ? Date.now() : 0;
    const onVis = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        return;
      }
      const away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      if (away < STALE_MS) return;
      recheckSession();
      router.refresh();
      window.dispatchEvent(new Event("unspool:reload"));
    };
    // A new version of the site went out while the tab was open: the old page's code files are gone. Reload once
    // (not in a loop) to get the new version, instead of a screen that never opens.
    const chunkFailed = (msg: string) => /ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(msg);
    const recover = (msg: string) => {
      if (!chunkFailed(msg)) return;
      try {
        const last = Number(sessionStorage.getItem(RELOADED) ?? 0);
        if (Date.now() - last < 60e3) return;
        sessionStorage.setItem(RELOADED, String(Date.now()));
      } catch {}
      window.location.reload();
    };
    const onError = (e: ErrorEvent) => recover(`${e.message} ${e.error?.name ?? ""}`);
    const onRejection = (e: PromiseRejectionEvent) => recover(`${(e.reason as Error)?.message ?? e.reason} ${(e.reason as Error)?.name ?? ""}`);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, [router]);
  return null;
}
