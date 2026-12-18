"use client";

import { Bell, MessageCircleMore, X } from "lucide-react";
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
      {/* Flat: a solid disc in the accent with a dark icon, no tinted glow. */}
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-thread text-[#08110e]" aria-hidden>
        <MessageCircleMore size={20} strokeWidth={2.2} />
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
 * Bottom sheet for someone waiting on the queue without notifications. Instead of an icon and a pitch, it shows the
 * actual notification they'd get (with their upload's name), so the ask explains itself.
 * Only shown while push is "off" or "needs-install" (the caller checks); "Not now" just closes it.
 */
export function NotifyPopup({ onClose, name }: { onClose: () => void; /** The queued upload, for the preview. */ name?: string | null }) {
  const { state, busy, enable } = usePush();
  useEffect(() => {
    track("push_popup_shown", state);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);
  const install = state === "needs-install";
  const title = name?.trim() ? `\u201c${name.trim()}\u201d is waiting. Tap Ready to make it.` : "Your queued upload is waiting. Tap Ready to make it.";
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 sm:items-center sm:px-5"
      role="dialog"
      aria-modal
      aria-label="Get a ping when it's ready"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      data-testid="notify-popup"
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 36 }}
        className="w-full max-w-[440px] rounded-t-[28px] bg-surface px-5 pt-3 sm:rounded-[28px]"
        style={{ paddingBottom: "max(20px, calc(env(safe-area-inset-bottom) + 12px))" }}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-ink/15" aria-hidden />
        {/* The notification itself, as it would land on their lock screen */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18, type: "spring", stiffness: 300, damping: 24 }}
          className="mt-5 flex items-start gap-3 rounded-[18px] bg-ink/[0.07] p-3 text-left"
          aria-hidden
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static app icon */}
          <img src="/apple-touch-icon-180.png" alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-[9px]" />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-ink">Your free reel is ready</span>
            </span>
            <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-muted">{title}</span>
          </span>
        </motion.div>

        <h2 className="mt-5 font-display text-[22px] leading-tight text-ink">Get a ping for your next free reel</h2>
        <p className="mt-1.5 text-[14px] leading-snug text-muted">
          {install ? (
            <>
              iPhones only allow it from the Home Screen. Tap <b className="font-semibold text-ink">Share</b>, then <b className="font-semibold text-ink">Add to Home Screen</b>, and open Unspool from there.
            </>
          ) : (
            // What the daily notification run really sends: the ready ping on the day the free reel comes back (in the
            // afternoon, US Eastern), and the Daily refresh question on other days. It used to promise nothing else.
            "A ping on the day your next free reel is ready, and the Daily refresh question from your spools. Turn them off in the menu any time."
          )}
        </p>
        <div className="mt-5 flex items-center gap-2">
          {!install && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const err = await enable("queue_popup");
                if (err) toast(err, 4000);
                else onClose();
              }}
              className="min-h-[50px] flex-1 rounded-full bg-thread px-4 text-[15.5px] font-semibold text-paper hover:opacity-90 disabled:opacity-60"
              data-testid="notify-popup-enable"
            >
              {busy ? "Turning on..." : "Notify me"}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`min-h-[50px] rounded-full px-5 text-[15px] font-medium text-muted hover:text-ink ${install ? "flex-1 bg-ink/[0.07] text-ink" : ""}`}
            data-testid="notify-popup-later"
          >
            {install ? "Got it" : "Not now"}
          </button>
        </div>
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
