"use client";

import Link from "next/link";
import { useEffect } from "react";
import { flush, track } from "../analytics/track";
import { Wordmark } from "../ui/icons";

/**
 * /i/<code>: says who it's from in a line, notes the invite in this browser (/api/referral/open sets a signed cookie),
 * then goes on to the normal start. It never waits more than a few seconds, and "Get started" goes at once.
 */
export function InviteLanding({ code, reward }: { code: string; reward: number }) {
  useEffect(() => {
    let left = false;
    const go = () => {
      if (left) return;
      left = true;
      window.location.replace("/");
    };
    track("referral_link_opened", code);
    flush();
    const opened = Date.now();
    const cap = window.setTimeout(go, 4000);
    void fetch("/api/referral/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) })
      .catch(() => undefined)
      // Long enough to read the line above the button, no longer.
      .finally(() => window.setTimeout(go, Math.max(0, 1200 - (Date.now() - opened))));
    return () => {
      left = true;
      window.clearTimeout(cap);
    };
  }, [code]);
  return (
    <main className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-paper px-6 text-center" data-testid="invite-landing">
      <Wordmark size={26} />
      <h1 className="mt-6 font-display text-[28px] leading-tight text-ink">You&apos;re invited</h1>
      <p className="mt-3 max-w-[340px] text-[15px] leading-snug text-muted">
        Unspool turns your notes, slides or any topic into short study reels. Make a free account and your first reel, and you and the friend who invited you each
        get {reward} free reels.
      </p>
      <Link href="/" replace className="mt-7 rounded-full bg-thread px-6 py-3 text-[15px] font-semibold text-paper hover:opacity-90" data-testid="invite-continue">
        Get started
      </Link>
    </main>
  );
}
