"use client";

import { Bell, BellRing, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "../ui/toast";
import { track } from "../analytics/track";
import { usePush } from "./use-push";

const DISMISS = "unspool_push_card_dismissed";

/** The Studio card: turn notifications on (or, on an iPhone in Safari, how to add Unspool to the Home Screen first). */
export function NotifyCard() {
  const { state, busy, enable } = usePush();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        setHidden(localStorage.getItem(DISMISS) === "1");
      } catch {
        setHidden(false);
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);
  if (hidden || (state !== "off" && state !== "needs-install")) return null;
  const dismiss = () => {
    setHidden(true);
    track("push_card_dismissed");
    try {
      localStorage.setItem(DISMISS, "1");
    } catch {}
  };
  return (
    <section className="relative flex items-start gap-3 rounded-[20px] border border-line bg-surface p-4" data-testid="notify-card">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-thread/15 text-thread" aria-hidden>
        <BellRing size={19} strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1 pr-8">
        <div className="text-[15px] font-semibold text-ink">Get a ping when your reels are ready</div>
        {state === "needs-install" ? (
          <p className="mt-1 text-[13px] leading-snug text-muted">
            On iPhone, add Unspool to your Home Screen first: tap <b className="text-ink">Share</b>, then <b className="text-ink">Add to Home Screen</b>, and open it from there.
          </p>
        ) : (
          <>
            <p className="mt-1 text-[13px] leading-snug text-muted">And when your free reel or Daily refresh is waiting. No spam.</p>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const err = await enable("studio_card");
                if (err) toast(err, 4000);
              }}
              className="mt-3 min-h-[40px] rounded-full bg-ink px-4 text-[14px] font-semibold text-paper hover:opacity-90 disabled:opacity-60"
              data-testid="notify-enable"
            >
              {busy ? "Turning on..." : "Turn on notifications"}
            </button>
          </>
        )}
      </div>
      <button type="button" onClick={dismiss} aria-label="Not now" className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-ink">
        <X size={17} strokeWidth={2} aria-hidden />
      </button>
    </section>
  );
}

/**
 * Pop-up for someone waiting on the queue without notifications: a ping when their next free reel is ready.
 * Only shown while push is "off" or "needs-install" (the caller checks); "Not now" just closes it.
 */
export function NotifyPopup({ onClose }: { onClose: () => void }) {
  const { state, busy, enable } = usePush();
  useEffect(() => {
    track("push_popup_shown", state);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 px-5"
      role="dialog"
      aria-modal
      aria-label="Get a ping when it's ready"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      data-testid="notify-popup"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        className="relative w-full max-w-[340px] rounded-[24px] border border-line bg-surface p-5 text-center shadow-[0_20px_60px_rgba(0,0,0,.5)]"
      >
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full border border-line text-muted hover:text-ink">
          <X size={18} strokeWidth={2} aria-hidden />
        </button>
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-thread/15 text-thread" aria-hidden>
          <BellRing size={26} strokeWidth={2.1} />
        </span>
        <h2 className="mt-4 px-6 font-display text-[23px] leading-[1.08] text-ink">Want a ping when you can upload again?</h2>
        {state === "needs-install" ? (
          <p className="mt-2 text-[14px] leading-snug text-muted">
            On iPhone, add Unspool to your Home Screen first: tap <b className="text-ink">Share</b>, then <b className="text-ink">Add to Home Screen</b>, and open it from there.
          </p>
        ) : (
          <>
            <p className="mt-2 text-[14px] leading-snug text-muted">We&apos;ll let you know when your next free reel is ready. No spam.</p>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const err = await enable("queue_popup");
                if (err) toast(err, 4000);
                else onClose();
              }}
              className="mt-5 min-h-[52px] w-full rounded-full bg-thread px-4 text-[16px] font-semibold text-paper hover:opacity-90 disabled:opacity-60"
              data-testid="notify-popup-enable"
            >
              {busy ? "Turning on..." : "Turn on notifications"}
            </button>
          </>
        )}
        <button type="button" onClick={onClose} className="mt-1 w-full py-2.5 text-[13.5px] text-muted hover:text-ink" data-testid="notify-popup-later">
          {state === "needs-install" ? "Got it" : "Not now"}
        </button>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

/** On the loading screen: "Notify me when it's ready", the moment people are most likely to say yes. */
export function NotifyWhenReady() {
  const { state, busy, enable } = usePush();
  if (state === "on") return <p className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-white/70"><Bell size={14} strokeWidth={2.2} aria-hidden /> We&apos;ll ping you when it&apos;s ready.</p>;
  if (state !== "off") return null;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async (e) => {
        e.stopPropagation();
        const err = await enable("loading");
        if (err) toast(err, 4000);
      }}
      className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/25 px-3.5 text-[13.5px] font-semibold text-white hover:border-white/60 disabled:opacity-60"
      data-no-press
      data-testid="notify-when-ready"
    >
      <Bell size={15} strokeWidth={2.2} aria-hidden /> {busy ? "Turning on..." : "Notify me when it's ready"}
    </button>
  );
}

/** The menu's on/off row. */
export function NotifyToggle({ row }: { row: string }) {
  const { state, busy, enable, disable } = usePush();
  if (state === "loading" || state === "unsupported") return null;
  const on = state === "on";
  const hint = state === "needs-install" ? "Add Unspool to your Home Screen first" : state === "denied" ? "Blocked in your phone's settings" : null;
  return (
    <button
      type="button"
      className={row}
      disabled={busy || Boolean(hint)}
      onClick={async () => {
        if (on) return void disable();
        const err = await enable("menu");
        if (err) toast(err, 4000);
      }}
      aria-pressed={on}
      data-testid="notify-toggle"
    >
      <span>
        <span className="block">Notifications</span>
        {hint && <span className="block text-[12.5px] text-muted">{hint}</span>}
      </span>
      <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${on ? "bg-thread" : "bg-line"}`} aria-hidden>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-paper transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
