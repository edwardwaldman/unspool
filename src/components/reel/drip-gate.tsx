"use client";

import { Lock, X } from "lucide-react";
import { UltraIcon, type UltraIconKind } from "./ultra-icons";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { approxMonthly, FIRST_PAYMENT_BONUS, formatCents, nextTier, PLANS, TRIAL, type Tier } from "@/lib/plans";
import type { SpoolDTO, UsageDTO, ViewerDTO } from "@/lib/spool-types";
import { startCheckout, unlockReels, type CheckoutRequest } from "../billing/checkout";
import { SeeAllPlans } from "../billing/plan-picker";
import { shortDate } from "../billing/usage-meter";
import { formatCountdown, useCountdown } from "../ui/use-countdown";
import { nextEasternMidnight } from "@/lib/eastern";
import { PaywallSheet } from "./paywall-sheet";
import { track } from "../analytics/track";
import { CARD_NOTE, headlineTest, trialTermsLine, type ExperimentKey } from "@/lib/experiments-shared";
import { useExperiments } from "../analytics/experiments";

/** The A/B tests this paywall shows: logged as seen when it opens (once per visitor). */
const GATE_TESTS: ExperimentKey[] = ["paywall_headline"];
/** The trial offer also shows paywall_terms (only there: it is about the trial's terms). */
const TRIAL_GATE_TESTS: ExperimentKey[] = ["paywall_headline", "paywall_terms"];
const NO_TESTS: ExperimentKey[] = [];

/**
 * paywall_terms "test" (card 16): the trial's dated terms at this visitor's own price, in their own time zone. Kept
 * current while the offer is open (checked every 30 s). `cents` null (price not known yet): nothing shows.
 */
function TrialTermsLine({ cents }: { cents: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  const line = trialTermsLine({ now, trialDays: TRIAL.days, cents });
  if (!line) return null;
  return (
    <p className="mt-2 text-center text-[12.5px] leading-snug text-muted" data-testid="trial-terms-line">
      {line}
    </p>
  );
}

const NAME: Record<Tier, string> = { free: "Free", plus: "Plus", pro: "Pro", ultra: "Ultra" };

/** "1 reel", "2 reels", "1,200 reels". */
const reels = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "reel" : "reels"}`;
/** The owner's own account has a million credits a week: that reads as "Unlimited", not 1000000. */
const UNLIMITED = 1_000_000;

/** How long the card "thinks" before the offer shows (owner's call, Dec 13 2026: scrolling onto a locked reel threw the
 * offer up at once and read as spammy; a very short load first, then the offer). */
const THINK_MS = 1100;

function Modal({ label, onClose, children, compact = false, closeButton = true, thinking: thinkLabel }: { label: string; onClose: () => void; children: React.ReactNode; /** A small centred pop-up over the reel, on every screen size. */ compact?: boolean; /** The round X, a tap outside and Escape. Off for the trial offer (owner's call, Dec 9 2026): only its own "Keep waiting free" closes it. */ closeButton?: boolean; /** Show this short loading line in the card for THINK_MS before its contents. */ thinking?: string }) {
  const [thinking, setThinking] = useState(Boolean(thinkLabel));
  useEffect(() => {
    if (!thinking) return;
    const t = window.setTimeout(() => setThinking(false), THINK_MS);
    return () => window.clearTimeout(t);
  }, [thinking]);
  useEffect(() => {
    if (!closeButton) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, closeButton]);
  const reduce = useReducedMotion();
  // Owner's call (Dec 10 2026, a photo of the desktop page: "Center this"): on a wide screen the reel sits between the
  // sidebar and the side panel, not in the middle of the window, so the small pop-up is centred on the reel itself.
  // Padding moves the flex centre onto the reel's centre; on a phone (under 640 px) it stays centred in the window.
  const [pad, setPad] = useState<React.CSSProperties | undefined>(undefined);
  useLayoutEffect(() => {
    if (!compact) return;
    const place = () => {
      const el = document.querySelector<HTMLElement>('[data-testid="reel-track"]');
      const r = el?.getBoundingClientRect();
      const W = window.innerWidth, H = window.innerHeight;
      if (!r || !r.width || W < 640) return setPad(undefined);
      const x = r.left + r.width / 2, y = r.top + r.height / 2, px = 16, py = 12;
      setPad({
        paddingLeft: Math.max(px, 2 * x - W + px), paddingRight: Math.max(px, W - 2 * x + px),
        paddingTop: Math.max(py, 2 * y - H + py), paddingBottom: Math.max(py, H - 2 * y + py),
      });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [compact]);
  if (typeof document === "undefined") return null;
  // Owner's call (Dec 9 2026): it popped in abruptly. The dimmer fades in and the sheet eases up out of a slight scale,
  // with no bounce (an ease-out curve, not a spring); just the fade for people who turned motion off.
  const ease = [0.22, 1, 0.36, 1] as const;
  return createPortal(
    <motion.div
      className={`fixed inset-0 z-[80] flex justify-center overflow-y-auto ${compact ? "items-center bg-black/40 px-4 py-3" : "items-end bg-black/55 sm:items-center sm:px-4 sm:py-8"}`}
      style={pad}
      role="dialog"
      aria-modal
      aria-label={label}
      onClick={(e) => closeButton && e.target === e.currentTarget && onClose()}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3, ease }}
    >
      <motion.div
        className={`relative w-full rounded-[20px] border border-line bg-surface will-change-transform ${compact ? "max-w-[340px] p-4 shadow-[0_20px_60px_rgba(0,0,0,.5)]" : "max-w-[420px] p-6"}`}
        // A touch smaller as a whole (owner's call: it ran off the top of an iPhone with Safari's bars): zoom lays the
        // sheet out again at 92%, so text stays sharp, unlike a transform scale.
        style={compact ? { zoom: 0.92 } : undefined}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
        animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease, opacity: { duration: 0.3, ease } }}
        data-testid="unlock-sheet"
      >
        {closeButton && !thinking && (
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-line text-muted hover:text-ink">
            <X size={18} strokeWidth={1.5} />
          </button>
        )}
        {/* While it "thinks", the offer is laid out but hidden, so the card is already its full size and nothing jumps
            when the offer fades in over the loader. */}
        <motion.div
          style={{ visibility: thinking ? "hidden" : "visible" }}
          aria-hidden={thinking || undefined}
          initial={false}
          animate={{ opacity: thinking ? 0 : 1 }}
          transition={{ duration: 0.3, ease }}
        >
          {children}
        </motion.div>
        {thinking && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6" role="status" data-testid="gate-thinking">
            <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-line border-t-thread" aria-hidden />
            <p className="text-center font-display text-[19px] leading-tight text-ink">{thinkLabel}</p>
            <div className="h-1.5 w-40 overflow-hidden rounded-full bg-line" aria-hidden>
              <motion.div className="h-full rounded-full bg-thread" initial={{ width: "8%" }} animate={{ width: "92%" }} transition={{ duration: THINK_MS / 1000, ease: "easeOut" }} />
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>,
    document.body,
  );
}

function useCheckout(documentId: string | undefined, reel: number) {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const go = async (key: string, req: CheckoutRequest) => {
    setErr(null);
    setBusy(key);
    const e = await startCheckout(req, documentId, reel);
    if (e) {
      setErr(e);
      setBusy(null);
    }
  };
  return { busy, setBusy, err, setErr, go };
}

/**
 * Free tier: reel 1 of each document is free, then the next reel can be unlocked every FREE_REEL_INTERVAL_MIN minutes
 * (generated on demand), up to FREE_REELS_PER_DAY a day. Shows the countdown, unlocks the reel when the timer is up,
 * and offers the free Plus trial, an upgrade, or a top-up.
 */
export function DripGate({ open, onClose, spool, usage, reel }: { open: boolean; onClose: () => void; spool: SpoolDTO; usage: UsageDTO; reel: number }) {
  const left = useCountdown(spool.nextFreeUnlockAt);
  const { busy, setBusy, err, setErr, go } = useCheckout(spool.id, reel);
  const [unlocking, setUnlocking] = useState(false);
  const tried = useRef(false);
  const capped = usage.freeUsedToday >= usage.freePerDay;
  // paywall_headline A/B test: the arm comes from the server (usage.exp); opening the paywall logs it as seen.
  useExperiments(open ? (usage.trialEligible ? TRIAL_GATE_TESTS : GATE_TESTS) : NO_TESTS);
  const headlineArm = usage.exp?.paywall_headline === "test";
  // paywall_terms A/B test (card 16), on the trial offer only: the dated terms line, a bigger Wait link, no loader.
  // The price is the server's (usage.prices.plus follows price_week, as the checkout does); no arms known, no line.
  const termsArm = usage.trialEligible && usage.exp?.paywall_terms === "test";
  const termsCents = usage.exp && Number.isFinite(usage.prices?.plus?.cents) ? usage.prices.plus.cents : null;
  // Free reels reset at 12:00 AM Eastern.
  const resetLeft = useCountdown(nextEasternMidnight());
  const nextReel = spool.freeReels + 1;
  const timerUp = !spool.nextFreeUnlockAt || left === 0;
  const canFree = timerUp && !capped && reel === nextReel;

  // Callbacks kept in a ref, so a parent re-render never restarts (and re-sends) the unlock below.
  const latest = useRef({ onClose, setErr, freePerDay: usage.freePerDay });
  useEffect(() => {
    latest.current = { onClose, setErr, freePerDay: usage.freePerDay };
  });
  // Timer is up and they opened the next reel: unlock it (the server checks again) and generate it now.
  useEffect(() => {
    if (!open || !canFree || tried.current) return;
    tried.current = true;
    setUnlocking(true);
    // The phone's clock can run a second or two ahead of the server's, so the server may still say "wait" right as
    // the countdown hits zero. Keep asking for a little while instead of giving up silently (the reel only started
    // after scrolling away and back, which reopened this and asked again).
    let cancelled = false;
    let timer = 0;
    const attempt = (n: number) =>
      unlockReels(spool.id, "free").then((r) => {
        if (cancelled) return;
        if (r.status === "wait" && n < 12) {
          timer = window.setTimeout(() => attempt(n + 1), 2500);
          return;
        }
        setUnlocking(false);
        const { onClose: close, setErr: fail, freePerDay } = latest.current;
        if (r.status === "ok") close();
        else if (r.status === "cap") fail(`You've used today's ${freePerDay === 1 ? "free reel" : `${freePerDay} free reels`}.`);
        else if (r.status === "wait") fail("Almost ready. Try again in a few seconds.");
        else fail(r.error ?? "Couldn't unlock this reel.");
      });
    void attempt(0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      // Closed mid-retry: let the next open try again.
      tried.current = false;
      setUnlocking(false);
    };
  }, [open, canFree, spool.id]);

  if (!open) return null;
  // Their free reel is ready (the wait is over): just unlock it, with a small note instead of the paywall. Returning
  // visitors opening their document hit this first, and a full paywall popping up over a free reel read as being
  // asked to pay for it (Dec 8 2026: one came back hours later and left 3 s after it appeared). The paywall still opens
  // if the unlock fails (err), and when they tap to unlock a reel that isn't free yet.
  if (canFree && !err && typeof document !== "undefined") {
    return createPortal(
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[80] flex justify-center px-4" role="status" data-testid="free-unlocking">
        <div className="rounded-full border border-line bg-surface px-4 py-2.5 text-[14px] font-semibold text-thread shadow-[0_10px_30px_rgba(0,0,0,.45)]">
          Unspooling your next free reel
        </div>
      </div>,
      document.body,
    );
  }
  const unlockAll = () => (usage.trialEligible ? go("trial", { kind: "trial" }) : go("plus", { kind: "subscription", tier: "plus" }));
  const locked = spool.reels.filter((r) => r.locked);
  // Two titles, not three: the Plus card below needs the room on a phone.
  const upNext = locked.slice(0, 2);

  // Dec 2026 rewrite: the countdown used to be the biggest thing here, with one button and no word about the card, and
  // 22 of 24 people who tapped the trial left Stripe's card form within seconds. Now it leads with what's locked (from
  // their own document), spells out the trial (card needed, $0 today, the dates, the reminder), and the free wait
  // becomes a small line with a clear "keep waiting" way out.
  return (
    <Modal label="Watch every reel" onClose={onClose} compact closeButton={!usage.trialEligible} thinking={termsArm ? undefined : `Unspooling reel ${reel}…`}>
      {/* The trial offer (owner's call, Dec 9 2026): no X and no "Unlock the rest of your reels"; the heading is what's
          locked in their own document. Only "Keep waiting free" at the bottom closes it (no tap outside, no Escape). */}
      {usage.trialEligible ? (
        <h2 className="flex items-center gap-2 font-display text-[21px] leading-[1.1]" data-testid="drip-headline">
          {/* Bold and red, like an error (owner's call): a true red, not the coral of the A+ stamp. */}
          <Lock size={21} strokeWidth={3} className="shrink-0 text-[#ff4545]" aria-hidden />
          {headlineArm ? headlineTest(locked.length) : locked.length > 0 ? `${locked.length} ${locked.length === 1 ? "reel" : "reels"} locked in this document` : "Unlock the rest of your reels"}
        </h2>
      ) : (
        <h2 className="mr-10 font-display text-[24px] leading-[1.08]" data-testid="drip-headline">
          {headlineArm ? headlineTest(locked.length) : locked.length > 1 ? `${locked.length} more reels in this document` : locked.length === 1 ? "1 more reel in this document" : "Watch every reel"}
        </h2>
      )}
      {!usage.trialEligible && upNext.length > 0 && (
        <ul className="mt-3 space-y-1.5" data-testid="drip-up-next">
          {upNext.map((r) => (
            <li key={r.id} className="flex items-center gap-2.5 rounded-[12px] border border-line bg-paper px-3 py-2">
              <Lock size={13} strokeWidth={2.2} className="shrink-0 text-thread" aria-hidden />
              <span className="font-mono text-[11px] text-muted">{r.index}</span>
              <span className="min-w-0 truncate text-[14px] font-medium text-ink">{r.title || r.hook}</span>
            </li>
          ))}
          {locked.length > upNext.length && <li className="pl-1 text-[12.5px] text-muted">and {locked.length - upNext.length} more</li>}
        </ul>
      )}

      {unlocking ? (
        <p className="mt-4 rounded-[14px] border border-line py-3 text-center text-[15px] font-semibold text-thread" data-testid="drip-countdown">Unspooling your next free reel</p>
      ) : !capped && left === 0 ? (
        <p className="mt-4 rounded-[14px] border border-line py-3 text-center text-[14px] font-semibold text-thread" data-testid="drip-countdown">Open part {nextReel} to unspool it free</p>
      ) : null}

      {usage.trialEligible ? <UltraCard /> : <PlusCard sample={false} cents={usage.prices.plus.cents} />}

      <button
        type="button"
        onClick={unlockAll}
        disabled={busy !== null}
        className="mt-3 min-h-[62px] w-full rounded-full bg-thread px-4 text-[19px] font-bold text-paper hover:opacity-90 disabled:opacity-60"
        data-testid="trial-cta"
      >
        {busy === "trial" || busy === "plus" ? "Loading..." : usage.trialEligible ? "Unlock My A+ Free" : `Get Plus · ${formatCents(usage.prices.plus.cents)}/week`}
      </button>
      {/* No terms under the trial button (owner's call, Dec 9 2026): the price after the trial and the card are spelled out on
          Stripe's page before a card is entered, and the trial emails (confirmation, reminder 3 hours before) repeat them. */}
      {/* card_note A/B test: one small, true line under the trial button (TRIAL: card required, $0 today, a day of Ultra,
          cancel any time in Plan & billing). Control keeps the button bare, as before. */}
      {/* paywall_terms "test": the one dated line takes the place of card_note's line (card 16: one line, not two). */}
      {termsArm && <TrialTermsLine cents={termsCents} />}
      {usage.trialEligible && !termsArm && usage.exp?.card_note === "test" && (
        <p className="mt-2 text-center text-[12.5px] leading-snug text-muted" data-testid="card-note">
          {CARD_NOTE}
        </p>
      )}
      {usage.trialEligible ? null : (
        <>
          <p className="mt-2 text-center text-[12px] leading-snug text-muted">Card needed. Cancel any time in Plan & billing.</p>
          <SeeAllPlans trialEligible={false} />
        </>
      )}

      {/* The free way, kept but small: the wait and a clear way to take it. */}
      {!unlocking && (capped || left > 0) && (
        <button
          type="button"
          onClick={onClose}
          className={termsArm ? "mt-1 block min-h-[44px] w-full py-3 text-center text-[13px] leading-5 text-muted/80 underline underline-offset-4 hover:text-ink" : "mt-2.5 block w-full text-center text-[12px] text-muted/80 underline underline-offset-4 hover:text-ink"}
          data-testid="keep-waiting"
        >
          Wait <span className="font-mono tabular-nums" data-testid={capped ? "reset-countdown" : "drip-countdown"}>{formatCountdown(capped ? resetLeft : left)}</span> for 1 reel
        </button>
      )}
      {/* With no countdown to show (the free reel is ready, or unlocking), the trial offer still needs its one way out. */}
      {usage.trialEligible && (unlocking || !(capped || left > 0)) && (
        <button type="button" onClick={onClose} className="mt-3 w-full rounded-[14px] border border-line py-3 text-center text-[14px] font-semibold text-ink underline underline-offset-4 hover:text-thread" data-testid="keep-waiting">
          Keep watching free
        </button>
      )}
      {usage.topup > 0 && (
        <button
          type="button"
          disabled={busy !== null}
          onClick={async () => {
            setBusy("use");
            const r = await unlockReels(spool.id, "credits");
            setBusy(null);
            if (r.status === "ok") onClose();
            else setErr("Couldn't use your top-up credits.");
          }}
          className="mt-3 w-full text-center text-[13px] text-thread hover:underline"
        >
          {busy === "use" ? "Unlocking" : `Use top-up credits (${usage.topup} left)`}
        </button>
      )}
      {err && (
        <p role="alert" className="mt-2 text-center text-[13px] text-coral">
          {err}
        </p>
      )}
    </Modal>
  );
}

/** What Plus gives, every line true of the plan (lib/plans.ts): no "unlimited" (Plus is 40 reels a week). */
const PLUS_PERKS: { icon: UltraIconKind; title: string; body: string }[] = [
  { icon: "first", title: "Zero waiting", body: "Every reel the moment you want it. No 5-minute timer." },
  { icon: "film", title: `${PLANS.plus.credits} reels every week`, body: "Get through whole chapters in one sitting." },
  { icon: "pages", title: `${Math.round(PLANS.plus.maxPages / PLANS.free.maxPages)}× longer documents`, body: `Up to ${PLANS.plus.maxPages} pages per upload (${PLANS.free.maxPages} on free).` },
  { icon: "clean", title: "No watermark, your own style", body: "Pick the look of your reels." },
];

/** What the trial day gives, every line true of Ultra (lib/plans.ts) while the trial runs. */
// A number on every line (owner's call), each true of the trial or of Ultra: Ultra's limits (1,200 pages and reels a
// week, shown as "1,000+"), no daily upload limit on paid Ultra (api/uploads), the trial's own caps (which turn
// anything past them down with a "free trial mode" message), the first-payment bonus (lib/plans.ts, granted in
// lib/stripe.ts invoicePaid), and the trial reminder (3 hours before a one-day trial ends: SHORT_REMIND_MS in
// lib/trial-notice.ts). The last line answers the worry about being charged.
const thousandPlus = (n: number) => (n > 1000 ? "1,000+" : n.toLocaleString("en-US"));
/** A hand-drawn lime squiggle under a word (an SVG wave repeated along the bottom, so it never cuts through a glyph). */
const SQUIGGLE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='6' viewBox='0 0 12 6'%3E%3Cpath d='M0 3 Q3 0 6 3 T12 3' fill='none' stroke='%23d3f05a' stroke-width='1.8' stroke-linecap='round'/%3E%3C/svg%3E")`;
/** `num`: a figure (1,000+, $50), drawn bigger than a squiggled word (owner's call, Dec 9 2026). */
const U = ({ children, num = false }: { children: React.ReactNode; num?: boolean }) => (
  <span className={`inline-block pb-[5px] font-extrabold leading-[1.05] ${num ? "text-[1.5em] tracking-[-0.02em]" : "text-[1.14em]"}`} style={{ backgroundImage: SQUIGGLE, backgroundRepeat: "repeat-x", backgroundPosition: "0 100%", backgroundSize: "12px 6px" }}>{children}</span>
);
const ULTRA_PERKS: { icon: UltraIconKind; title: React.ReactNode; body?: string }[] = [
  { icon: "pages", title: <><U num>{thousandPlus(PLANS.ultra.maxPages)}</U> pages</>, body: "Entire textbooks" },
  { icon: "film", title: <><U num>{thousandPlus(PLANS.ultra.credits)}</U> reels/week</>, body: "Learn in hours" },
  { icon: "summary", title: <><U num>Unlimited</U> uploads & searches</> },
  { icon: "gift", title: <><U num>${FIRST_PAYMENT_BONUS.dollars}</U> free credit</>, body: `+${Math.floor(FIRST_PAYMENT_BONUS.credits / 100) * 100} bonus reels when you stay` },
  { icon: "unlock", title: <><U num>$0</U> to start</>, body: "Unlock your A+ streak" },
];

/** Three real reels fanned out, the hero at the top of the Ultra card. */
const HERO_REELS = ["/go/dna.jpg", "/go/mito.jpg", "/demo/reel-2.jpg"];

/**
 * The trial as an Ultra taster (owner's call, Dec 8 2026): a hero of real reels and the word ULTRA, what Ultra gives
 * with small animated icons in flat colours (no glow), then the price line.
 */
function UltraCard() {
  return (
    <div className="mt-2 overflow-hidden rounded-[18px] border border-line bg-paper" data-testid="ultra-card">
      <div className="relative h-[124px] overflow-hidden" aria-hidden>
        <div className="absolute left-4 right-[60px] top-3 z-10">
          {/* No "Ace every test": FULL / ACCESS / — $0 stacked big, filling the hero (owner's mock-up, Dec 9 2026) */}
          <div className="font-headline text-[31px] font-bold leading-[0.98] tracking-[-0.03em] text-ink min-[380px]:text-[36px]">FULL<br />ACCESS<br /><span className="whitespace-nowrap text-thread">— $0</span></div>
        </div>
        {/* An A+ stamp on the reels: the grade the card is promising */}
        <div className="absolute right-3 top-2.5 z-20 flex h-10 w-10 rotate-[12deg] items-center justify-center rounded-full border-2 border-coral bg-paper font-headline text-[17px] font-bold leading-none text-coral min-[380px]:h-11 min-[380px]:w-11 min-[380px]:text-[18px]">
          A+
        </div>
        <div className="absolute -bottom-6 right-2 flex">
          {HERO_REELS.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- three small static stills
            <img
              key={src}
              src={src}
              alt=""
              width={540}
              height={960}
              className={`-ml-4 h-[72px] w-[40px] rounded-[7px] border-2 border-paper object-cover ${i === 0 ? "hidden min-[380px]:block" : ""}`}
              style={{ transform: `rotate(${(i - 1) * 9}deg) translateY(${i === 1 ? -10 : 4}px)`, zIndex: i === 1 ? 2 : 1 }}
            />
          ))}
        </div>
      </div>
      <ul className="divide-y divide-line border-t border-line">
        {ULTRA_PERKS.map(({ icon, title, body }) => (
          <li key={icon} className="grid grid-cols-[30px_1fr] items-center gap-x-3 px-3.5 py-1.5 min-[380px]:px-4">
            <UltraIcon kind={icon} />
            <span className="min-w-0">
              <span className="block text-balance text-[14px] font-bold leading-[1.2] tracking-[-0.01em] text-ink min-[380px]:text-[15px]">{title}</span>
              {body && <span className="mt-0.5 block text-balance text-[12px] leading-[1.2] text-muted min-[380px]:text-[12.5px]">{body}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The paywall sells Plus instead of only pushing a button (owner's call, Dec 8 2026): what you get, big and bold, then
 * the offer. With the sample still unused the offer is 3 reels free with no card; after it, Plus itself.
 */
/** `cents`: Plus's weekly price from the server (the price_week A/B arm), the one the checkout charges. */
function PlusCard({ sample, cents }: { sample: boolean; cents: number }) {
  return (
    <div className="mt-4 rounded-[16px] border border-line bg-paper p-3.5" data-testid="plus-card">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-[19px] leading-none text-ink">Unspool Plus</span>
        <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-muted">Built for exam week</span>
      </div>
      <ul className="mt-3 space-y-2.5">
        {PLUS_PERKS.map(({ icon, title, body }) => (
          <li key={title} className="flex items-center gap-3">
            <UltraIcon kind={icon} />
            <span className="min-w-0 leading-tight">
              <span className="block text-[15px] font-bold text-ink">{title}</span>
              <span className="block text-[12.5px] text-muted">{body}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 border-t border-line pt-2.5 text-[13px] font-semibold text-ink">
        {sample ? `Try it now: your next ${TRIAL.maxReels} reels free. No card.` : `${formatCents(cents)}/week. Cancel any time.`}
      </div>
    </div>
  );
}


/**
 * Paid tiers out of credits (the hook): how much they've unspooled this week and what the next tier
 * gives, plus a top-up. When credits are available again it spends them on this document instead.
 */
export function UpgradeSheet({ open, onClose, spool, usage, reel }: { open: boolean; onClose: () => void; spool: SpoolDTO | null; usage: UsageDTO; reel: number }) {
  const { busy, setBusy, err, setErr, go } = useCheckout(spool?.id, reel);
  if (!open) return null;
  const next = nextTier(usage.tier);
  const cur = usage.tier === "free" ? null : usage.prices[usage.tier];
  const nxt = next ? usage.prices[next] : null;
  const times = cur && nxt ? Math.round(nxt.credits / Math.max(1, usage.allowance || cur.credits)) : null;
  const available = usage.left + usage.topup;
  const unlimited = usage.allowance >= UNLIMITED;
  const locked = spool?.reels.filter((r) => r.locked).length ?? 0;
  const canUnlock = available > 0 && Boolean(spool) && locked > 0;
  const unlockable = Math.min(locked, available);
  // The headline says where they are: reels still locked here that their credits can open, or (out of credits) how
  // much they have watched this week. "You've unspooled 0 reels this week" over an Ultra account with credits read wrong.
  const headline = canUnlock
    ? locked === 1
      ? "Unlock the last reel of this document"
      : `${reels(locked)} left in this document`
    : usage.used > 0
      ? `You've unspooled ${reels(usage.used)} this week.${next && times ? ` ${NAME[next]} gives you ${times}× more.` : ""}`
      : `You're out of credits for this week.${next && times ? ` ${NAME[next]} gives you ${times}× more.` : ""}`;
  const balance = unlimited ? "Unlimited credits." : available > 0 ? `You have ${available.toLocaleString("en-US")} ${available === 1 ? "credit" : "credits"}.` : `Your credits reset ${shortDate(usage.resetsAt)}.`;

  return (
    <Modal label="Out of credits" onClose={onClose}>
      <p className="text-[13px] font-semibold text-thread">{NAME[usage.tier]}{usage.trialing ? " trial" : ""}</p>
      <h2 className="mt-2.5 mr-10 font-display text-[26px] leading-[1.1]" data-testid="upgrade-headline">
        {headline}
      </h2>
      <p className="mt-2 text-[14px] leading-snug text-muted" data-testid="upgrade-balance">
        {balance}
        {locked > 0 && !canUnlock ? ` ${reels(locked)} of this document ${locked === 1 ? "is" : "are"} locked.` : ""}
      </p>

      {next && nxt && cur && (
        <div className="mt-5 grid grid-cols-2 border-l border-t border-line text-[13px]" data-testid="tier-compare">
          {[
            [NAME[usage.tier], cur],
            [NAME[next], nxt],
          ].map(([name, p], i) => (
            <div key={i} className={`border-b border-r border-line p-3 ${i === 1 ? "bg-paper" : ""}`}>
              <div className={`text-[12.5px] font-semibold ${i === 1 ? "text-thread" : "text-muted"}`}>{name as string}</div>
              <div className="mt-1 text-[20px] font-semibold tabular-nums text-ink">{(p as { credits: number }).credits.toLocaleString("en-US")}</div>
              <div className="text-[11.5px] text-muted">reels a week</div>
              <div className="mt-2 text-[12.5px] tabular-nums">{formatCents((p as { cents: number }).cents)}/week</div>
              <div className="text-[10.5px] text-muted">{approxMonthly((p as { cents: number }).cents)}</div>
            </div>
          ))}
        </div>
      )}

      {canUnlock && spool ? (
        <button
          type="button"
          disabled={busy !== null}
          onClick={async () => {
            setBusy("use");
            const r = await unlockReels(spool.id, "credits");
            setBusy(null);
            if (r.status === "ok") onClose();
            else setErr("Couldn't unlock with credits.");
          }}
          className="btn-primary mt-5 w-full py-3.5 text-[15px]"
        >
          {busy === "use" ? "Unlocking" : `Unlock ${reels(unlockable)} with credits`}
        </button>
      ) : next ? (
        <button type="button" onClick={() => go("up", { kind: "subscription", tier: next })} disabled={busy !== null} className="btn-primary mt-5 w-full py-3.5 text-[15px]">
          {busy === "up" ? "Opening" : `Upgrade to ${NAME[next]}`}
        </button>
      ) : null}
      {/* Its own pill with room above it (the two pills touched). The price in the UI font with even-width figures. */}
      <button type="button" onClick={() => go("topup", { kind: "topup" })} disabled={busy !== null} className={`btn-secondary ${canUnlock || next ? "mt-3" : "mt-5"} w-full justify-between px-4 py-3 text-[14.5px]`}>
        <span>{busy === "topup" ? "Loading..." : `Top up ${reels(usage.topupCredits)}`}</span>
        <span className="text-[13.5px] tabular-nums text-muted">{formatCents(usage.topupCents)} once</span>
      </button>
      {err && (
        <p role="alert" className="mt-2 text-center text-[13px] text-coral">
          {err}
        </p>
      )}
      <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">Upgrades charge the difference at once; downgrades start next period. No refunds. Top-up credits never expire.</p>
    </Modal>
  );
}

/** What a locked reel opens: sign-in (signed out or demo), the free drip gate, or the upgrade sheet. */
export function UnlockSheet({ open, onClose, spool, viewer, reel, reason }: { open: boolean; onClose: () => void; spool: SpoolDTO; viewer: ViewerDTO | null; reel: number; /** "replay": opened by playing a free reel again (logged as such). */ reason?: "replay" }) {
  const usage = viewer?.usage;
  // Visit log: when the offer is shown and closed, and why it showed (so the owner panel can see where people stop).
  const shownWhy = useRef<string | null>(null);
  useEffect(() => {
    const why = reason ?? (spool.demo || !viewer?.signedIn || !usage ? "signin" : usage.tier !== "free" ? "upgrade" : usage.freeUsedToday >= usage.freePerDay ? "cap" : spool.nextFreeUnlockAt && Date.parse(spool.nextFreeUnlockAt) > Date.now() ? "wait" : "free");
    if (open && !shownWhy.current) {
      shownWhy.current = why;
      track("paywall_shown", `${why}:${reel}`);
    } else if (!open && shownWhy.current) {
      track("paywall_closed", `${shownWhy.current}:${reel}`);
      shownWhy.current = null;
    }
  }, [open, reel, reason, spool.demo, spool.nextFreeUnlockAt, viewer?.signedIn, usage]);
  if (spool.demo || !viewer?.signedIn || !usage) return <PaywallSheet open={open} onClose={onClose} spool={spool} viewer={viewer} reel={reel} />;
  if (usage.tier === "free") return <DripGate key={`${spool.nextFreeUnlockAt}-${reel}`} open={open} onClose={onClose} spool={spool} usage={usage} reel={reel} />;
  return <UpgradeSheet open={open} onClose={onClose} spool={spool} usage={usage} reel={reel} />;
}
