"use client";

import { Check, X, Zap } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { formatCents, TOPUP_PACKS, topupSavingsPct, type TopupPack } from "@/lib/plans";
import type { UsageDTO } from "@/lib/spool-types";
import { startCheckout } from "../billing/checkout";
import { shortDate } from "../billing/usage-meter";

const POLL_MS = 20_000;
const UNLIMITED = 100_000;

// One copy of the account's credits for the page, however many components show them (the bar, the queue timer, the
// style pop-up, the plan list). Each used to poll /api/credits on its own (3-4 at once on a free Studio, each a profile
// read and two ledger queries), and one mounted later started empty, so its upgrade button took the pay-now path
// before it knew the account could still take the free trial.
let credits: UsageDTO | null = null;
let creditsLoading: Promise<void> | null = null;
const creditsListeners = new Set<() => void>();
let stopPolling: (() => void) | null = null;

/** Ask the server once; calls made while an ask is in flight share it. */
function loadCredits(): Promise<void> {
  creditsLoading ??= (async () => {
    const res = await fetch("/api/credits", { cache: "no-store" }).catch(() => null);
    const body = res?.ok ? ((await res.json().catch(() => null)) as { usage?: UsageDTO } | null) : null;
    // Keep the last answer on a failure; and nothing is kept once no component shows the credits.
    if (!body?.usage || !creditsListeners.size) return;
    credits = body.usage;
    creditsListeners.forEach((l) => l());
  })().finally(() => {
    creditsLoading = null;
  });
  return creditsLoading;
}

/** Every component that shows the credits asks for them as it mounts (shared), and one poll runs while any is shown. */
function subscribeCredits(listener: () => void) {
  creditsListeners.add(listener);
  void loadCredits();
  if (!stopPolling) {
    const tick = () => document.visibilityState === "visible" && void loadCredits();
    const id = window.setInterval(tick, POLL_MS);
    window.addEventListener("focus", tick);
    window.addEventListener("unspool:reload", tick);
    document.addEventListener("visibilitychange", tick);
    stopPolling = () => {
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
      window.removeEventListener("unspool:reload", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }
  return () => {
    creditsListeners.delete(listener);
    if (creditsListeners.size) return;
    stopPolling?.();
    stopPolling = null;
    // Nothing shows them now: the next screen asks afresh (it may even be another account by then).
    credits = null;
  };
}

/** The shared store behind useCredits, for scripts/billing-flow-test.mts. */
export const creditsStore = { subscribe: subscribeCredits, get: () => credits };

/** The account's credits, kept live: polled while the tab is visible, and refreshed on focus and after any unlock or purchase. */
export function useCredits() {
  return useSyncExternalStore(subscribeCredits, () => credits, () => null);
}

/** Spendable credits: this week's allowance left plus top-ups (free accounts: top-ups, with free reels shown beside). */
function counts(u: UsageDTO) {
  const free = u.tier === "free";
  const weekly = free ? Math.max(0, u.freePerDay - u.freeUsedToday) : u.left;
  return { free, weekly, total: (free ? 0 : weekly) + u.topup, unlimited: u.allowance >= UNLIMITED };
}

/** "47 credits" + Recharge: the live meter at the top of Studio. */
export function CreditBar({ size = "md", recharge = true }: { size?: "md" | "lg"; /** Show the Recharge button (off where the header carries it). */ recharge?: boolean }) {
  const usage = useCredits();
  const [open, setOpen] = useState(false);
  // The credit usage breakdown (owner's call, Dec 8 2026): tap the count to see where the credits are.
  const [usageOpen, setUsageOpen] = useState(false);
  const c = usage ? counts(usage) : null;
  const big = size === "lg";
  // Free accounts (owner's call, Dec 9 2026): today's free reels as the usage sheet shows them, "Free reels today ·
  // 0 of 3 used", a bar and when they come back, instead of "0 credits left".
  if (usage && c?.free && !usage.trialing) {
    const pct = usage.freePerDay ? Math.min(100, Math.round((usage.freeUsedToday / usage.freePerDay) * 100)) : 0;
    return (
      <>
        <div className="rounded-[16px] border border-line bg-surface px-4 py-3" data-testid="credit-bar" data-tour="credit-bar">
          <button type="button" onClick={() => setUsageOpen(true)} className="block w-full text-left" aria-live="polite" aria-label="See your credit usage" data-testid="credit-usage-open">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-semibold text-ink">Free reels today</span>
              <span className="text-[15px] font-semibold tabular-nums text-ink" data-testid="credit-count">
                {usage.freeUsedToday} of {usage.freePerDay} used
              </span>
            </div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
              <div className="h-full rounded-full bg-thread transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </div>
          </button>
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-[12.5px] text-muted">
              One every {usage.freeIntervalMin} minutes, resets at 12:00 AM Eastern{usage.topup ? ` · ${usage.topup} top-up` : ""}
            </span>
            {recharge && (
              <button type="button" onClick={() => setOpen(true)} className="shrink-0 rounded-full bg-thread px-3.5 py-1.5 text-[13px] font-semibold text-paper transition-opacity hover:opacity-90" data-testid="recharge">
                Recharge
              </button>
            )}
          </div>
        </div>
        <RechargePopup open={open} onClose={() => setOpen(false)} />
        <UsageSheet usage={usage} open={usageOpen} onClose={() => setUsageOpen(false)} onRecharge={() => { setUsageOpen(false); setOpen(true); }} />
      </>
    );
  }
  return (
    <>
      <div className={`flex items-center gap-3 rounded-[16px] border border-line bg-surface ${big ? "px-4 py-2.5" : "px-3.5 py-2.5"}`} data-testid="credit-bar" data-tour="credit-bar">
        <Zap size={big ? 18 : 16} className="shrink-0 text-thread" aria-hidden />
        <button type="button" onClick={() => setUsageOpen(true)} className="min-w-0 flex-1 text-left" aria-live="polite" aria-label="See your credit usage" data-testid="credit-usage-open">
          <div className={`font-display leading-none tabular-nums text-ink ${big ? "text-[22px]" : "text-[20px] ipad:text-[24px]"}`} data-testid="credit-count">
            {!c ? <span className="text-muted">…</span> : c.unlimited ? "Unlimited" : c.total.toLocaleString("en-US")}
            {c && !c.unlimited && <span className="ml-1.5 text-[13px] font-sans text-muted">{c.total === 1 ? "credit" : "credits"} left</span>}
          </div>
          {usage && c && !c.unlimited && (
            <div className="mt-1 truncate text-[11.5px] tabular-nums text-muted ipad:text-[13px]">
              {c.free
                ? `${c.weekly} free ${c.weekly === 1 ? "reel" : "reels"} today${usage.topup ? `, ${usage.topup} top-up` : ""}`
                : `${c.weekly} this week, ${usage.topup} top-up, resets ${shortDate(usage.resetsAt)}`}
              <span className="ml-1 text-thread">· Usage</span>
            </div>
          )}
        </button>
        {recharge && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="shrink-0 rounded-full bg-thread px-4 py-2 text-[13.5px] font-semibold text-paper transition-opacity hover:opacity-90 ipad:text-[15px]"
            data-testid="recharge"
          >
            Recharge
          </button>
        )}
      </div>
      <RechargePopup open={open} onClose={() => setOpen(false)} />
      <UsageSheet usage={usage} open={usageOpen} onClose={() => setUsageOpen(false)} onRecharge={() => { setUsageOpen(false); setOpen(true); }} />
    </>
  );
}

/** One row of the usage breakdown: a label, a value, and a bar when there's an amount out of a total. */
function UsageRow({ label, value, note, used, of }: { label: string; value: string; note?: string; used?: number; of?: number }) {
  const pct = used != null && of ? Math.min(100, Math.round((used / of) * 100)) : null;
  return (
    <div className="py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[14px] font-semibold text-ink">{label}</span>
        <span className="text-[14px] font-semibold tabular-nums text-ink">{value}</span>
      </div>
      {pct != null && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className="h-full rounded-full bg-thread" style={{ width: `${pct}%` }} />
        </div>
      )}
      {note && <div className="mt-1.5 text-[12.5px] text-muted">{note}</div>}
    </div>
  );
}

/** Where the account's credits stand: plan, this week's allowance (or today's free reels), top-up and bonus credits. */
function UsageSheet({ usage, open, onClose, onRecharge }: { usage: UsageDTO | null; open: boolean; onClose: () => void; onRecharge: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (typeof document === "undefined") return null;
  const free = usage?.tier === "free";
  const plan = !usage ? "" : usage.trialing ? `${usage.tier[0].toUpperCase()}${usage.tier.slice(1)} free trial` : free ? "Free" : `${usage.tier[0].toUpperCase()}${usage.tier.slice(1)}`;
  return createPortal(
    <AnimatePresence>
      {open && usage && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:px-4" key="usage">
          <motion.div className="absolute inset-0 bg-black/60" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
          <motion.div
            role="dialog"
            aria-modal
            aria-label="Credit usage"
            className="relative w-full max-w-[420px] rounded-t-[22px] border border-line bg-surface px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-5 sm:rounded-[22px]"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            data-testid="credit-usage"
          >
            <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full border border-line text-muted hover:text-ink">
              <X size={18} strokeWidth={1.5} />
            </button>
            <h2 className="font-display text-[22px] text-ink">Credit usage</h2>
            <p className="mt-1 text-[13px] text-muted">1 credit makes 1 reel.</p>
            <div className="mt-3 divide-y divide-line border-y border-line">
              <UsageRow label="Plan" value={plan} note={usage.trialing && usage.trialEndsAt ? `Trial ends ${shortDate(usage.trialEndsAt)}` : undefined} />
              {free ? (
                <UsageRow label="Free reels today" value={`${usage.freeUsedToday} of ${usage.freePerDay} used`} used={usage.freeUsedToday} of={usage.freePerDay} note={`One every ${usage.freeIntervalMin} minutes, resets at 12:00 AM Eastern`} />
              ) : usage.allowance >= UNLIMITED ? (
                <UsageRow label="This week" value="Unlimited" />
              ) : (
                <UsageRow label={usage.trialing ? "This trial" : "This week"} value={`${usage.used} of ${usage.allowance} used`} used={usage.used} of={usage.allowance} note={`${usage.left} left, resets ${shortDate(usage.resetsAt)}`} />
              )}
              <UsageRow label="Top-up and bonus credits" value={`${usage.topup.toLocaleString("en-US")} left`} note="Never expire. Used after your plan's credits." />
            </div>
            <button type="button" onClick={onRecharge} className="mt-4 min-h-[48px] w-full rounded-full bg-thread text-[15px] font-semibold text-paper hover:opacity-90">
              Recharge
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Recharge on its own (the phone Studio's header, next to the account icon): opens the same top-up sheet. */
export function RechargeButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full bg-thread px-3.5 py-2 text-[13.5px] font-semibold text-paper transition-opacity hover:opacity-90 ipad:px-4 ipad:text-[15px]"
        data-testid="recharge"
      >
        Recharge
      </button>
      <RechargePopup open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Recharge as a centred pop-up that springs in (and fades out), closed by the ×, a tap outside or Escape. */
function RechargePopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center px-4" key="recharge">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
          <motion.div
            role="dialog"
            aria-modal
            aria-label="Recharge credits"
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="relative flex max-h-[88dvh] w-full max-w-[400px] flex-col overflow-hidden rounded-[24px] bg-surface shadow-[0_24px_70px_rgba(0,0,0,.55)]"
          >
            <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-paper text-muted hover:text-ink">
              <X size={18} strokeWidth={2} aria-hidden />
            </button>
            <RechargePanel />
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** The top-up packs: the small one at full price, bigger ones cheaper per credit. */
function RechargePanel() {
  const best = TOPUP_PACKS[TOPUP_PACKS.length - 1].id;
  // Pick a pack (a radio list), then one button buys it.
  const [picked, setPicked] = useState<TopupPack["id"]>(best);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const pack = TOPUP_PACKS.find((p) => p.id === picked) ?? TOPUP_PACKS[0];
  const buy = async () => {
    setBusy(true);
    setErr(null);
    const problem = await startCheckout({ kind: "topup", pack: pack.id, returnTo: "/studio" });
    if (problem) {
      setErr(problem);
      setBusy(false);
    }
  };
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col" data-testid="recharge-panel">
      <div className="shrink-0 px-5 pb-3 pt-5">
        <h2 className="pr-12 font-display text-[24px] leading-[1.1] text-ink">Recharge credits</h2>
        <p className="mt-1.5 text-[13px] leading-snug text-muted">1 credit = 1 reel. Top-up credits never expire and are used after your weekly ones. The bigger the pack, the less each credit costs.</p>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-5 py-2 [mask-image:linear-gradient(transparent,#000_14px,#000_calc(100%-14px),transparent)]" role="radiogroup" aria-label="Credit pack">
        {TOPUP_PACKS.map((p) => {
          const save = topupSavingsPct(p);
          const on = p.id === picked;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={busy}
              onClick={() => setPicked(p.id)}
              className={`flex w-full items-center gap-3 rounded-[16px] border px-4 py-3 text-left transition-colors disabled:opacity-60 ${on ? "border-thread bg-thread/[0.07]" : "border-line hover:bg-white/[0.03]"}`}
              data-testid={`pack-${p.id}`}
            >
              {/* the selection mark: an empty ring, or a filled lime circle with a tick */}
              <span className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 transition-colors ${on ? "border-thread bg-thread text-paper" : "border-line"}`} aria-hidden>
                {on && <Check size={13} strokeWidth={3.2} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="whitespace-nowrap font-display text-[19px] leading-none tabular-nums text-ink">{p.credits} credits</span>
                  {save > 0 && <span className="whitespace-nowrap rounded-[4px] bg-thread px-1.5 py-[1px] font-mono text-[10.5px] font-semibold text-paper">SAVE {save}%</span>}
                  {p.id === best && <span className="whitespace-nowrap font-mono text-[10.5px] text-thread">BEST VALUE</span>}
                </span>
                <span className="mt-1 block font-mono text-[11.5px] tabular-nums text-muted">
                  {(p.priceCents / p.credits).toFixed(1)}¢ per credit{save === 0 ? ", full price" : ""}
                </span>
              </span>
              <span className="shrink-0 text-[16px] font-semibold tabular-nums text-ink">{formatCents(p.priceCents)}</span>
            </button>
          );
        })}
      </div>
      <div className="shrink-0 px-5 pb-5 pt-3 shadow-[0_-10px_20px_-12px_rgba(0,0,0,.6)]">
        <button
          type="button"
          onClick={buy}
          disabled={busy}
          className="min-h-[52px] w-full rounded-full bg-thread px-4 text-[16px] font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
          data-testid="recharge-buy"
        >
          {busy ? "Opening checkout..." : `Buy ${pack.credits} credits for ${formatCents(pack.priceCents)}`}
        </button>
        {err && <p className="mt-3 text-center text-[13px] text-coral">{err}</p>}
      </div>
    </div>
  );
}
