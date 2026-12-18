"use client";

import { X } from "lucide-react";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { startCheckout } from "../billing/checkout";
import { SeeAllPlans } from "../billing/plan-picker";
import { TrialTerms } from "../billing/trial-terms";
import { toast } from "../ui/toast";
import { formatCountdown, useCountdown } from "../ui/use-countdown";
import { useCredits } from "./credit-bar";
import { NotifyPopup } from "../push/notify-ui";
import { usePush } from "../push/use-push";

/**
 * Tapping the timer: skip the wait (the free trial, or Plus once the trial is used), see every plan, or keep waiting.
 * With `justQueued` it's the pop-up right after an upload joins the queue.
 */
export function SkipPopup({ left, onClose, justQueued = false }: { left: number; onClose: () => void; justQueued?: boolean }) {
  const usage = useCredits();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const skip = async () => {
    setBusy(true);
    const err = await startCheckout(usage?.trialEligible ? { kind: "trial", returnTo: "/studio" } : { kind: "subscription", tier: "plus", returnTo: "/studio" });
    if (err) {
      toast(err, 4000);
      setBusy(false);
    }
  };
  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 px-5"
      role="dialog"
      aria-modal
      aria-label={justQueued ? "Added to your queue" : "Skip the wait"}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      data-testid="skip-popup"
    >
      <div className="relative w-full max-w-[340px] rounded-[20px] border border-line bg-surface p-5 text-center shadow-[0_20px_60px_rgba(0,0,0,.5)]">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full border border-line text-muted hover:text-ink">
          <X size={18} strokeWidth={2} aria-hidden />
        </button>
        <h2 className="px-10 font-display text-[24px] leading-[1.05] text-ink">{justQueued ? "Added to your queue" : <>Don&apos;t want to wait?</>}</h2>
        {justQueued && <p className="mt-2 text-[14px] leading-snug text-muted">Free accounts make one spool at a time. This one starts when your next free reel is ready.</p>}
        {left > 0 && (
          <>
            <p className="mt-3 text-[12.5px] font-semibold text-muted">Next free reel in</p>
            <p className="mt-1 font-mono text-[40px] font-bold leading-none tracking-[-0.03em] text-ink" aria-live="off">
              {formatCountdown(left)}
            </p>
          </>
        )}
        <button
          type="button"
          onClick={skip}
          disabled={busy}
          className="mt-5 min-h-[52px] w-full rounded-full bg-thread px-4 text-[16px] font-semibold text-paper hover:opacity-90 disabled:opacity-60"
          data-testid="skip-cta"
        >
          {busy ? "Loading..." : usage?.trialEligible ? "Try Ultra free" : "Skip the wait"}
        </button>
        {usage?.trialEligible && <TrialTerms className="mt-2 text-center text-[12.5px] text-muted" />}
        <SeeAllPlans returnTo="/studio" trialEligible={usage?.trialEligible} />
        <button type="button" onClick={onClose} className="w-full py-2 text-[13.5px] text-muted hover:text-ink" data-testid="skip-keep">
          {justQueued ? "Got it, I'll wait" : "Keep waiting"}
        </button>
      </div>
    </div>,
    document.body,
  );
}

const ASKED = "unspool_notify_ask"; // the day the notifications pop-up was last shown

/**
 * Right after an upload is queued (the uploader lands on /?queued=1): say so once, with Skip the wait. Then, for
 * anyone waiting on a free reel without notifications (at most once a day), offer a ping for when it's ready.
 */
export function QueuedNotice({ nextAt, name }: { nextAt: string | null; /** The next queued upload. */ name?: string | null }) {
  const left = useCountdown(nextAt);
  const [open, setOpen] = useState(false);
  const [notify, setNotify] = useState(false);
  const { state: push } = usePush();
  const canAsk = push === "off" || push === "needs-install";
  const askNotify = () => {
    if (!canAsk || !nextAt || Date.parse(nextAt) <= Date.now()) return;
    const today = new Date().toDateString();
    try {
      if (localStorage.getItem(ASKED) === today) return;
      localStorage.setItem(ASKED, today);
    } catch {}
    setNotify(true);
  };

  const wanted = useRef<boolean | null>(null); // read the URL once, even when effects run twice
  useEffect(() => {
    if (wanted.current === null) {
      const url = new URL(window.location.href);
      wanted.current = url.searchParams.has("queued");
      if (wanted.current) {
        url.searchParams.delete("queued");
        window.history.replaceState(window.history.state, "", url);
      }
    }
    if (!wanted.current) return;
    const t = window.setTimeout(() => setOpen(true), 0);
    return () => window.clearTimeout(t);
  }, []);
  // Waiting without notifications and no queued pop-up on screen: ask a moment after the Studio opens.
  useEffect(() => {
    if (!canAsk || wanted.current) return;
    const t = window.setTimeout(askNotify, 1500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAsk]);
  if (open)
    return (
      <SkipPopup
        left={left}
        justQueued
        onClose={() => {
          setOpen(false);
          askNotify();
        }}
      />
    );
  return notify ? <NotifyPopup name={name} onClose={() => setNotify(false)} /> : null;
}

/**
 * Free accounts: the countdown to their next free reel, and how many uploads are waiting in the queue for it.
 * A Skip the wait button goes straight to checkout. When it reaches zero the page reloads, and the next queued upload shows a Ready button
 * (nothing starts on its own: src/lib/queue.ts).
 */
/**
 * `onReady` runs when the free reel is ready and they tap the lime "Ready now" button: the studio makes the queued upload
 * whose turn has come (`mode` "make"), or else opens the file picker. `mode` "waiting": a queued upload waits for the
 * one being set up, so there's nothing to tap yet (the Studio reads itself again until its turn comes).
 */
export function QueueTimer({
  nextAt,
  queued,
  onReady,
  pending = false,
  mode = "pick",
}: {
  nextAt: string | null;
  queued: number;
  onReady: () => void;
  pending?: boolean;
  mode?: "pick" | "make" | "waiting";
}) {
  const router = useRouter();
  const left = useCountdown(nextAt);
  // The countdown that last re-read the page: once per countdown, not once per page (a Studio left open waits on the
  // next free reel again after the first refresh, and the second countdown running out re-read nothing).
  const fired = useRef<string | null>(null);
  const usage = useCredits();
  const [busy, setBusy] = useState(false);
  const skip = async () => {
    setBusy(true);
    const err = await startCheckout(usage?.trialEligible ? { kind: "trial", returnTo: "/studio" } : { kind: "subscription", tier: "plus", returnTo: "/studio" });
    if (err) {
      toast(err, 4000);
      setBusy(false);
    }
  };
  useEffect(() => {
    if (!nextAt || left > 0 || fired.current === nextAt) return;
    if (Date.parse(nextAt) > Date.now()) return; // the shared clock hasn't ticked yet
    fired.current = nextAt;
    router.refresh();
  }, [left, nextAt, router]);

  if (left > 0) {
    return (
      <div className="rounded-[16px] border border-line px-4 py-3" data-testid="queue-timer">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-semibold text-muted">Next free reel in</div>
            {queued > 0 && (
              <div className="mt-0.5 text-[13px] text-muted">
                {queued} {queued === 1 ? "upload" : "uploads"} queued, ready then
              </div>
            )}
          </div>
          <div className="font-mono text-[26px] font-bold tabular-nums leading-none text-ink" aria-live="off">
            {formatCountdown(left)}
          </div>
        </div>
        {/* One tap to skip: the free trial when they can still take it, otherwise Plus */}
        <button
          type="button"
          onClick={skip}
          disabled={busy}
          className="mt-3 min-h-[44px] w-full rounded-full bg-thread px-4 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
          data-testid="timer-skip"
        >
          {busy ? "Loading..." : usage?.trialEligible ? "Try Ultra free" : "Skip the wait"}
        </button>
        {usage?.trialEligible && <TrialTerms className="mt-2 text-center text-[12px] text-muted" />}
      </div>
    );
  }
  // The free reel is there, but the queued upload waits for the one being set up: say so (no button to tap yet).
  if (mode === "waiting") {
    return (
      <div className="flex min-h-[62px] items-center justify-between gap-3 rounded-[16px] border border-line py-2.5 pl-4 pr-4" data-testid="queue-timer" data-mode="waiting">
        <div className="text-[12.5px] font-semibold text-muted">Next free reel</div>
        <div className="text-right text-[13px] text-muted">After the one being made</div>
      </div>
    );
  }
  // Ready: the row stays an outlined box and only "Ready now" is a lime button, which starts the upload the free reel is waiting for.
  return (
    <div className="flex items-center justify-between gap-3 rounded-[16px] border border-line py-2.5 pl-4 pr-2.5" data-testid="queue-timer" data-mode={mode}>
      <div className="text-[12.5px] font-semibold text-muted">Next free reel</div>
      <button
        type="button"
        onClick={onReady}
        disabled={pending}
        aria-label={mode === "make" ? "Next free reel ready now: make your queued upload" : "Next free reel ready now: upload a document"}
        className="min-h-[40px] shrink-0 rounded-full bg-thread px-5 text-[14px] font-semibold text-paper transition-[opacity,transform] hover:opacity-90 active:scale-[0.97] disabled:opacity-60"
        data-testid="timer-ready"
      >
        {pending ? (mode === "make" ? "Starting..." : "Opening...") : "Ready now"}
      </button>
    </div>
  );
}
