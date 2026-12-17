"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { track } from "../analytics/track";

/** Our extra history entry is the same address plus this hash (Next's router rewrites history.state, not the URL). */
const HASH = "#making";

/**
 * While reel 1 of a fresh upload is being made, the first back press asks before leaving instead of throwing the wait
 * away (Dec 2026: people pressed back mid-load, mostly in in-app browsers on Android, and landed on the start page).
 * One extra history entry is added while `on`; it is removed again when `on` ends (reel ready, an error). "Leave" goes
 * back for real; "Stay" re-arms the guard once.
 */
export function useBackGuard(on: boolean): { asking: boolean; stay: () => void; leave: () => void } {
  const [asking, setAsking] = useState(false);
  const [armedAt, setArmedAt] = useState(0);

  useEffect(() => {
    if (!on) return;
    let armed = false;
    const onPop = () => {
      if (!armed || window.location.hash === HASH) return;
      armed = false;
      track("loading_back_asked", "");
      setAsking(true);
    };
    // Deferred a tick so a mount that is immediately undone (React's dev double-mount) adds nothing.
    const t = window.setTimeout(() => {
      if (window.location.hash) return; // the page uses its own hash: leave history alone
      try {
        window.history.pushState(window.history.state, "", window.location.pathname + window.location.search + HASH);
      } catch {
        return;
      }
      armed = true;
      window.addEventListener("popstate", onPop);
    }, 0);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("popstate", onPop);
      // Still on our entry (reel ready, an error): drop it so the back button isn't left needing two presses.
      if (armed && window.location.hash === HASH) window.history.back();
    };
  }, [on, armedAt]);

  return {
    asking,
    stay: () => {
      track("loading_back_stay", "");
      setAsking(false);
      setArmedAt(Date.now());
    },
    leave: () => {
      track("loading_back_leave", "");
      setAsking(false);
      window.history.back();
    },
  };
}

export function BackGuardSheet({ open, onStay, onLeave }: { open: boolean; onStay: () => void; onLeave: () => void }) {
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 sm:items-center sm:px-4" role="dialog" aria-modal aria-label="Your reel is almost ready" data-testid="back-guard">
      <div className="w-full max-w-[400px] rounded-t-[22px] border border-line bg-surface p-6 pb-[max(24px,env(safe-area-inset-bottom))] sm:rounded-[20px]">
        <h2 className="font-display text-[24px] leading-[1.1]">Your reel is almost ready</h2>
        <p className="mt-2 text-[14.5px] leading-snug text-muted">It&apos;s being made right now. If you leave now, you&apos;ll miss it starting.</p>
        <button type="button" onClick={onStay} className="mt-5 min-h-[50px] w-full rounded-full bg-thread px-4 text-[15.5px] font-semibold text-paper hover:opacity-90" data-testid="back-guard-stay">
          Stay and watch
        </button>
        <button type="button" onClick={onLeave} className="mt-2 min-h-[44px] w-full text-center text-[14px] font-medium text-muted hover:text-ink" data-testid="back-guard-leave">
          Leave
        </button>
      </div>
    </div>,
    document.body,
  );
}
