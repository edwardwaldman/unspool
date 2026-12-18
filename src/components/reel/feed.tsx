"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReelDTO, SpoolDTO, ViewerDTO } from "@/lib/spool-types";
import { MAX_REELS } from "@/lib/config";
import { track } from "../analytics/track";
import { ChevronDown, ChevronUp, FilterIcon, HomeIcon, PlayIcon } from "../ui/icons";
import { toast } from "../ui/toast";
import { useIsDesktop } from "../ui/use-media";
import type { UploadState } from "../upload/upload-store";
import { LoadingReel, useLoadingHold } from "./loading-reel";
import { LockedReel } from "./locked-reel";
import { MoreSheet } from "./more-sheet";
import { freeAtFor } from "../ui/use-countdown";
import { UnlockSheet } from "./drip-gate";
import { ReelView } from "./reel-view";
import { ShareSheet } from "./share-sheet";
import { HomeScreenTip } from "./home-screen-tip";
import { useMakeAhead } from "../spool/use-make-ahead";
import { useExperiments } from "../analytics/experiments";
import { useReelViewTracking } from "./use-view-tracking";
import { unlockVoice } from "./voice";
import { unlockReelAudio } from "./audio-session";
import { PAYWALL_ONCE_MS, type ExperimentKey } from "@/lib/experiments-shared";

/** The A/B tests a free (or signed-out) viewer of a document's reels takes part in; logged as seen when the feed opens. */
const FEED_TESTS: ExperimentKey[] = ["price_week", "card_note", "paywall_once"];
const NO_TESTS: ExperimentKey[] = [];
/** paywall_once: when each paywall reason last showed in this tab (shared across documents). */
const paywallLastShown = new Map<string, number>();
/** Why a locked reel's paywall shows (the same reasons UnlockSheet logs). "free": a free reel that is ready, not an ask. */
function paywallWhy(spool: SpoolDTO, viewer: ViewerDTO | null) {
  const usage = viewer?.usage;
  if (spool.demo || !viewer?.signedIn || !usage) return "signin";
  if (usage.tier !== "free") return "upgrade";
  if (usage.freeUsedToday >= usage.freePerDay) return "cap";
  return spool.nextFreeUnlockAt && Date.parse(spool.nextFreeUnlockAt) > Date.now() ? "wait" : "free";
}

export type FeedItem = { key: string; spool: SpoolDTO | null; reel: ReelDTO | null };

// The free plan's gates, shared by the phone feed and the desktop workbench (the workbench had neither: a free reel
// played again and again there, and the paywall_once test never applied on desktop).

/**
 * paywall_once (A/B test, lib/experiments-shared.ts): in the "test" arm, landing on a locked reel opens the paywall for
 * a given reason at most once a minute (control: every locked reel, as before). Opening the feed logs the tests seen.
 */
export function usePaywallOnce(viewer: ViewerDTO | null) {
  const exp = useExperiments(!viewer?.signedIn || viewer.usage?.tier === "free" ? FEED_TESTS : NO_TESTS);
  return (viewer?.usage?.exp?.paywall_once ?? exp?.variants.paywall_once) === "test";
}
/** paywall_once: the paywall opened for this reason less than a minute ago (tapping a locked reel still opens it). */
export function paywallTooSoon(paywallOnce: boolean, spool: SpoolDTO, viewer: ViewerDTO | null) {
  const why = paywallWhy(spool, viewer);
  const last = paywallLastShown.get(why);
  return paywallOnce && why !== "free" && last !== undefined && Date.now() - last < PAYWALL_ONCE_MS;
}
/** paywall_once: the paywall just opened over this document. */
export function notePaywallShown(spool: SpoolDTO, viewer: ViewerDTO | null) {
  paywallLastShown.set(paywallWhy(spool, viewer), Date.now());
}
/**
 * Free plan (owner's call, Dec 9 2026): a free reel plays once; playing it again opens the offer on its document's
 * first locked reel. That reel's place in `items`, or -1 for no gate (a paid or unlocked document, the demo, a locked
 * reel, the signed-out preview, or nothing left to unlock).
 */
export function replayGateAt(items: FeedItem[], it: FeedItem, viewer: ViewerDTO | null, gate: PlayGateState | undefined) {
  if (viewer?.usage?.tier !== "free" || gate || !it.spool || it.spool.unlocked || it.spool.demo || it.reel?.locked) return -1;
  return items.findIndex((x) => x.spool?.id === it.spool?.id && x.reel?.locked);
}

/** How long a signed-out visitor's reel plays before it pauses for the sign-up sheet. */
export const PREVIEW_SECONDS = 5;

/**
 * The signed-out preview (owner's call, Dec 15 2026). "poster": the first frame under "Your reel is ready. Tap to play".
 * "preview": playing, for PREVIEW_SECONDS of reel time. "paused": held on the frame it reached, under "Sign up free to
 * keep watching" (the sign-up sheet opens over it). "locked": the preview was already used in this browser (a reload):
 * the first frame under the same sign-up button. Signed in, there is no gate and the reel carries on.
 */
export type PlayGateState = {
  phase: "poster" | "preview" | "paused" | "locked";
  /** Tapped the play pill (inside the tap, so the sound may start). */
  play: () => void;
  /** The preview's seconds ran out. */
  reached: () => void;
  /** Tapped "Sign up free to keep watching". */
  signUp: () => void;
};
/** The reel plays (or holds where it stopped, still mounted) rather than sitting on its poster frame. */
export const gateLetsPlay = (g: PlayGateState | undefined) => !g || g.phase === "preview" || g.phase === "paused";

/**
 * What one feed slot shows for its reel: the loading reel while it's being written, the locked teaser,
 * or the playable reel. Shared by the mobile feed and the desktop workbench player.
 */
export function ReelSlot({
  item,
  upload,
  active,
  onScreen = false,
  total,
  bottomInset,
  topInset = 0,
  onRetry,
  onUnlock,
  onMore,
  onEnded,
  onAdvance,
  onShare,
  gate,
  trialEligible = false,
  unlockAll,
  replayGate,
  held = false,
  visible = false,
}: {
  item: FeedItem;
  /** Part of it is on screen (sliding in or out during a swipe): it shows its picture, never an empty frame. */
  visible?: boolean;
  upload: UploadState | null;
  active: boolean;
  /** A sheet or pop-up is over the reel on screen: it pauses where it is (and carries on when it closes). */
  held?: boolean;
  /** The reel ended and stayed ended for a moment: move on to the next one. */
  onAdvance?: () => void;
  /** The reel on screen, even while a sheet over it pauses it (it keeps its 3D scene). */
  onScreen?: boolean;
  total: number;
  bottomInset: number;
  /** Room for overlays drawn over the top of the frame (the feed's tabs). */
  topInset?: number;
  /** A failed reel's "Try again" (none: no retry offered, e.g. a team's training seen by a member). */
  onRetry?: () => void;
  onUnlock: () => void;
  onMore: () => void;
  onEnded: () => void;
  onShare?: () => void;
  unlockAll?: () => void;
  /** Free plan: playing a finished free reel again opens the paywall (ReelView). */
  replayGate?: () => void;
  /** Signed-out preview: the play pill, the 5-second preview and the sign-up button over the paused reel. */
  gate?: PlayGateState;
  trialEligible?: boolean;
}) {
  const r = item.reel;
  // Owner's call (Dec 13): once the loading card is up, it stays at least LOADING_MIN_MS and ticks through every step,
  // even when the reel is ready sooner, so it reads as real work. A reel that was ready before its slot ever showed
  // the card plays at once.
  const loading = !r || (!r.locked && (r.status !== "ready" || !r.script));
  // Real work earns the hold: a reel row still being made, an upload in flight, or a spool still being read/planned.
  // A slot whose card only covered the feed fetching an already-finished reel (back from checkout, a reload) doesn't.
  const working = r ? r.status !== "ready" : !!upload || (!!item.spool && item.spool.status !== "ready" && item.spool.status !== "failed");
  const hold = useLoadingHold(item.key, loading, active || onScreen || visible, working);
  if (hold.held && r && !r.locked) {
    return <LoadingReel spool={item.spool} upload={upload} reelIndex={r.index} finishing holdKey={item.key} bottomInset={bottomInset} />;
  }
  // A ready reel with no script (a broken row) shows as failed with a retry, instead of crashing the whole feed.
  if (loading) {
    return <LoadingReel spool={item.spool} upload={upload} reelIndex={r?.index ?? 1} failed={r?.status === "failed" || (r?.status === "ready" && !r?.script)} onRetry={onRetry} holdKey={item.key} bottomInset={bottomInset} />;
  }
  if (!r) return null;
  if (r.locked) {
    const s = item.spool;
    return <LockedReel reel={r} total={total} bottomInset={bottomInset} topInset={topInset} onUnlock={onUnlock} gateOpen={onScreen && (!active || held)} trialEligible={trialEligible} freeAt={s ? freeAtFor(r.index, s.freeReels, s.nextFreeUnlockAt) : null} />;
  }
  return <ReelView spool={item.spool!} reel={r} active={active} held={held} onScreen={onScreen || visible} total={total} chrome={{ bottomInset, topInset }} onMore={onMore} onEnded={onEnded} onAdvance={onAdvance} onShare={onShare} overlay={gate?.phase === "poster" ? <PlayGate onPlay={gate.play} /> : gate && gate.phase !== "preview" ? <KeepWatching onTap={gate.signUp} /> : undefined} poster={gate?.phase === "poster" || gate?.phase === "locked"} previewLimit={gate?.phase === "preview" ? { seconds: PREVIEW_SECONDS, onReached: gate.reached } : undefined} unlockAll={unlockAll} replayGate={replayGate} />;
}

/** The "more" sheet for a spool's reel (mute, speed, delete the document). A team's training seen by a member
 * (`readOnly`) has no delete or edit: those are the owner's, and only failed with "Couldn't delete" or "Not found". */
export function SpoolMoreSheet({ spool, reel, viewer, open, onClose, onDeleted }: { spool: SpoolDTO; reel?: ReelDTO | null; viewer?: ViewerDTO | null; open: boolean; onClose: () => void; onDeleted?: (spool: SpoolDTO) => void }) {
  const tier = viewer?.usage?.tier;
  const owned = !spool.demo && !spool.readOnly;
  return (
    <MoreSheet
      open={open}
      onClose={onClose}
      canDelete={owned}
      sensitive={spool.sensitive}
      editReelId={owned && reel && !reel.locked && reel.status === "ready" && !reel.streaming ? reel.id : undefined}
      canEdit={tier === "pro" || tier === "ultra"}
      canStyle={tier === "plus" || tier === "pro" || tier === "ultra"}
      onDelete={async () => {
        const res = await fetch(`/api/documents/${spool.id}`, { method: "DELETE" });
        onClose();
        if (res.ok) {
          toast("Document deleted");
          onDeleted?.(spool);
        } else toast("Couldn't delete. Try again.");
      }}
    />
  );
}

/**
 * Full-screen vertical feed with scroll-snap, like TikTok's For You page: one reel per screen,
 * autoplay on snap, swipe/scroll/arrow keys to move, locked reels open the paywall.
 */
export function Feed({
  items,
  viewer,
  tab,
  docHref,
  initialIndex = 0,
  onIndexChange,
  upload,
  onRetry,
  onDeleted,
  gate,
}: {
  items: FeedItem[];
  viewer: ViewerDTO | null;
  tab: "doc" | "all";
  docHref?: string;
  initialIndex?: number;
  onIndexChange?: (i: number) => void;
  upload?: UploadState | null;
  onRetry?: (spool: SpoolDTO | null) => void;
  onDeleted?: (spool: SpoolDTO) => void;
  /** Signed-out preview: the play pill, 5 seconds of the reel, then the sign-up sheet. */
  gate?: PlayGateState;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(initialIndex);
  // "Are you sure?" before leaving for the Studio while this document is still being unspooled.
  const [leaving, setLeaving] = useState<string | false>(false); // where they were heading
  const cur = items[index];
  const working = Boolean(
    cur &&
      ((cur.spool && cur.spool.status !== "ready" && cur.spool.status !== "failed") ||
        !cur.reel ||
        (cur.reel.status !== "ready" && cur.reel.status !== "failed" && !cur.reel.locked)),
  );
  const [paywallFor, setPaywallFor] = useState<number | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const dismissedPaywall = useRef<Set<string>>(new Set());
  // Why the offer is open when it isn't the locked reel itself: "replay" (a free reel played again), for the visit log.
  const [paywallReason, setPaywallReason] = useState<"replay" | undefined>();
  // Every locked reel opens the full paywall when it comes on screen (owner's call, Dec 10 2026: "instead of this put the
  // full access pop up", over the locked reel's own card). It replaced "once per document per tab" (Dec 2026, which left
  // the plain locked card on every later locked reel). Closed with "Wait", it stays closed until they move to another
  // reel and back.
  const lastLockedId = useRef<string | null>(null);
  const isDesktop = useIsDesktop();
  // No floating nav sits over the feed any more; just keep the overlays off the home indicator. Added to the phone's
  // own safe area (home-screen mode, landscape), where the mute button sat inside the swipe-home strip.
  const safeBottom = useSafeBottom();
  const bottomInset = isDesktop ? 0 : Math.max(14, safeBottom + 6);

  // The reel that plays runs a frame behind `index`. At a swipe's halfway point the reel being left pauses where it is
  // first, then the next one starts: going inactive reset the reel being left to its opening (first caption, no
  // picture) while a third of it was still on screen. It stays paused on its last frame until it is off screen.
  const [live, setLive] = useState(initialIndex);
  const [prevLive, setPrevLive] = useState(-1);
  // Which reels are at least partly on screen, first to last.
  const [span, setSpan] = useState<[number, number]>([initialIndex, initialIndex]);
  const spanRef = useRef(span);
  // Reels are followed by their key, not their place. All spools lists the newest document first, so a reel that
  // finishes there lands above the one being watched: going by place made the watched reel inactive for a moment (it
  // started over from its first beat) or put another reel in its place. Everything that points at a place moves with
  // its reel, in the same render, so the reel being watched never stops.
  const [placed, setPlaced] = useState(items);
  const [followed, setFollowed] = useState<{ to: number } | null>(null);
  if (placed !== items) {
    setPlaced(items);
    const at = (i: number) => {
      const key = placed[i]?.key;
      return key === undefined ? -1 : items.findIndex((it) => it.key === key);
    };
    const to = at(index);
    if (to >= 0 && to !== index) {
      const lo = at(span[0]), hi = at(span[1]);
      setIndex(to);
      setLive(live === index || at(live) < 0 ? to : at(live));
      setPrevLive(prevLive >= 0 ? at(prevLive) : -1);
      setSpan(lo >= 0 && hi >= lo ? [lo, hi] : [to, to]);
      setPaywallFor((p) => (p === null || at(p) < 0 ? null : at(p)));
      setFollowed({ to });
    }
  }
  useLayoutEffect(() => {
    spanRef.current = span;
  }, [span]);
  useLayoutEffect(() => {
    if (!followed) return;
    // Where the browser doesn't keep the scroll on the reel that was on screen (no scroll anchoring), it is put back there.
    const el = scroller.current;
    if (el?.clientHeight && Math.round(el.scrollTop / el.clientHeight) !== followed.to) el.scrollTo({ top: followed.to * el.clientHeight, behavior: "instant" });
    onIndexChange?.(followed.to);
  }, [followed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (live === index) return;
    const id = requestAnimationFrame(() => {
      setPrevLive(inSpan(live, spanRef.current) ? live : -1);
      setLive(index);
    });
    return () => cancelAnimationFrame(id);
  }, [index, live]);

  const scrollTo = useCallback((i: number, smooth = true) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ top: i * el.clientHeight, behavior: smooth ? "smooth" : "instant" });
  }, []);

  // Jump to the initial reel (e.g. back from checkout) without animation. A ?reel= past the reels there are lands
  // on the last one (it waited for a reel that never came and showed a blank screen).
  const didInit = useRef(false);
  useEffect(() => {
    if (didInit.current || !items.length) return;
    // Still loading (just the one placeholder, no reel yet): wait for the real reels. Jumping now clamped ?reel=3 to the
    // placeholder's 0 and never tried again, so phones back from Stripe landed on reel 1 instead of the locked reel
    // (13 of 14 returns, Dec 2026).
    if (initialIndex > 0 && items.length === 1 && !items[0].reel) return;
    didInit.current = true;
    const i = Math.min(initialIndex, items.length - 1);
    const jump = (tries: number) =>
      requestAnimationFrame(() => {
        // Not laid out yet (height 0): scrolling now goes nowhere, so try again next frame.
        if (!scroller.current?.clientHeight && tries < 30) return jump(tries + 1);
        if (i !== initialIndex) {
          setIndex(i);
          onIndexChange?.(i);
        }
        scrollTo(i, false);
      });
    jump(0);
  }, [initialIndex, items.length, scrollTo]); // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const h = el.clientHeight || 1;
    const lo = Math.max(0, Math.ceil((el.scrollTop - h + 2) / h));
    const hi = Math.min(items.length - 1, Math.floor((el.scrollTop + h - 2) / h));
    if (lo !== spanRef.current[0] || hi !== spanRef.current[1]) {
      spanRef.current = [lo, hi];
      setSpan([lo, hi]);
      // The reel left behind has gone off screen: from here on it is just a neighbour (reset, ready to start over).
      if (prevLive >= 0 && !inSpan(prevLive, spanRef.current)) setPrevLive(-1);
    }
    const i = Math.round(el.scrollTop / el.clientHeight);
    if (i !== index && i >= 0 && i < items.length) {
      setIndex(i);
      onIndexChange?.(i);
    }
  };

  // Keyboard navigation. Not while a sheet or pop-up is open: the feed scrolled under it, and with the summary open
  // the next reel played behind it.
  const sheetOpen = paywallFor !== null || moreOpen || shareOpen || Boolean(leaving);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLElement && t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (sheetOpen || document.querySelector("[aria-modal]")) return;
      if (e.key === " ") {
        // Space plays and pauses the reel (the reel itself listens); the browser's own Space paged the feed on to the
        // next reel. A focused button keeps Space for itself.
        if (!(t instanceof HTMLElement && t.closest("button,a,[role=button]"))) e.preventDefault();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        scrollTo(Math.min(items.length - 1, index + 1));
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        scrollTo(Math.max(0, index - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, items.length, scrollTo, sheetOpen]);

  // Swiping onto a locked reel slides up the paywall (once per reel, unless tapped again).
  const active = items[index];
  // A/B tests (lib/experiments-shared.ts). paywall_once "test": swiping onto a locked reel opens the paywall for a given
  // reason at most once a minute (control: every locked reel, as before). Tapping a locked reel always opens it.
  const paywallOnce = usePaywallOnce(viewer);
  // A paid document's later reels are made as the viewer gets near them.
  // Not for a team's training seen by a member: the request is the owner's (it only failed every 10 s).
  useMakeAhead(active?.spool?.readOnly ? null : active?.spool ?? null, active?.reel?.index ?? null, active?.reel ?? null);
  // Visit log: loading_done and reel_viewed (shared with the desktop workbench).
  useReelViewTracking(active);
  useEffect(() => {
    const r = active?.reel;
    // Never for reel 1 while its document is still being made: a locked reel 1 there is the moment before it's paid
    // for, not someone swiping onto a reel they haven't unlocked.
    const stillMaking = r?.index === 1 && active?.spool?.status !== "ready" && active?.spool?.status !== "failed";
    // A different reel than last time: a "Wait" on an earlier locked reel no longer holds.
    if (r?.id !== lastLockedId.current) {
      dismissedPaywall.current.clear();
      lastLockedId.current = r?.id ?? null;
    }
    const tooSoon = Boolean(active?.spool && paywallTooSoon(paywallOnce, active.spool, viewer));
    if (r?.locked && !stillMaking && !dismissedPaywall.current.has(r.id) && !tooSoon) {
      const t = setTimeout(() => setPaywallFor(index), 350);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setPaywallFor(null), 0);
    return () => clearTimeout(t);
  }, [active?.reel, index]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = (s: SpoolDTO | null) => s?.reels.length || s?.totalReels || MAX_REELS;
  // The first locked reel of the document on screen, for the unlock bar (free accounts only).
  const lockedCount = viewer?.usage?.tier === "free" && !gate ? items.filter((it) => it.spool?.id === active?.spool?.id && it.reel?.locked).length : 0;
  const firstLocked = lockedCount ? items.findIndex((it) => it.spool?.id === active?.spool?.id && it.reel?.locked) : -1;
  const unlockAt = firstLocked >= 0 ? firstLocked : null;
  const barShown = useRef(false);
  useEffect(() => {
    if (unlockAt === null || barShown.current) return;
    barShown.current = true;
    track("unlock_bar_shown", lockedCount);
  }, [unlockAt, lockedCount]);
  const paywallItem = paywallFor !== null ? items[paywallFor] : null;
  useEffect(() => {
    if (paywallItem?.spool) notePaywallShown(paywallItem.spool, viewer);
  }, [paywallItem?.spool, paywallFor]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    // A 9:16 frame, centred: on phones it is the whole screen; on a tablet it stays a vertical video with
    // every control (tabs, rail, captions, account line) on the video instead of spread across the screen.
    <div className="flex h-full w-full justify-center bg-black">
    <div className="relative aspect-[9/16] h-full max-w-full">
      <div
        ref={scroller}
        onScroll={onScroll}
        className="no-scrollbar h-full w-full snap-y snap-mandatory overflow-y-scroll overscroll-contain"
      >
        {items.map((it, i) => {
          const near = Math.abs(i - index) <= 1;
          const isActive = i === index;
          const visible = inSpan(i, span);
          // The "Are you sure?" leave pop-up too: the voice kept playing behind it.
          const sheet = paywallFor !== null || moreOpen || shareOpen || Boolean(leaving);
          // Playing, or paused on its last frame while it slides out (see `live`). Locked reels have nothing to play.
          const locked = Boolean(it.reel?.locked);
          // Free plan: a free reel plays once; playing it again opens the offer on this document's first locked reel.
          const firstLocked = replayGateAt(items, it, viewer, gate);
          const playing = locked ? isActive : i === live || (i === prevLive && visible);
          const content = !near ? (
            <div className="h-full w-full bg-paper" />
          ) : (
            <ReelSlot
              item={it}
              upload={i === 0 ? upload ?? null : null}
              // A sheet over the reel holds it where it is: going inactive reset it, so closing More, Share or the
              // unlock pop-up started the reel again from the top.
              active={playing && gateLetsPlay(gate)}
              held={(isActive && sheet) || (!locked && (i !== index || i !== live)) || gate?.phase === "paused"}
              visible={visible}
              gate={gate}
              trialEligible={Boolean(viewer?.usage?.trialEligible)}
              onScreen={isActive}
              total={total(it.spool)}
              bottomInset={bottomInset}
              topInset={30}
              // No "Try again" that does nothing: only when there is a retry, and never on a member's team training.
              onRetry={onRetry && !it.spool?.readOnly ? () => onRetry(it.spool) : undefined}
              onUnlock={() => {
                dismissedPaywall.current.delete(it.reel!.id);
                setPaywallFor(i);
              }}
              replayGate={
                firstLocked >= 0
                  ? () => {
                      dismissedPaywall.current.delete(items[firstLocked].reel!.id);
                      setPaywallReason("replay");
                      setPaywallFor(firstLocked);
                    }
                  : undefined
              }
              unlockAll={
                unlockAt !== null && it.spool?.id === active?.spool?.id
                  ? () => {
                      track("unlock_bar_tapped", lockedCount);
                      setPaywallFor(unlockAt);
                    }
                  : undefined
              }
              onMore={() => setMoreOpen(true)}
              // A member can't make share links for the manager's reels: the rail shares the site link instead.
              onShare={it.spool?.readOnly ? undefined : () => setShareOpen(true)}
              onEnded={() => {
                if (i + 1 >= items.length) return;
                // Finishing a free reel is the best moment for the offer: show it again on the next locked reel,
                // even if it was closed earlier (as on desktop). Swiping onto it by hand still shows it only once.
                const next = items[i + 1]?.reel;
                if (next?.locked) dismissedPaywall.current.delete(next.id);
              }}
              // The reel waits a moment on its end, then moves on; tapping replay, swiping or opening a sheet in that
              // moment cancels it (a bare timer used to scroll away anyway).
              onAdvance={() => {
                if (i + 1 < items.length) scrollTo(i + 1);
              }}
            />
          );
          return (
            <section key={it.key} className="h-full w-full snap-start snap-always" aria-label={it.reel?.title ?? "Loading reel"}>
              {content}
            </section>
          );
        })}
      </div>

      {/* Top tabs: This doc | All spools */}
      {/* Above the signed-out play gate, which covered Home and the tabs: every tap there opened sign-up. */}
      <div className={`pointer-events-none absolute inset-x-0 top-0 ${gate ? "z-[45]" : "z-30"} flex items-center justify-center pt-3`} style={{ textShadow: "0 1px 0 rgba(0,0,0,.55)" }}>
        {/* A short screen (a phone on its side) makes the frame narrow: smaller tabs, so Home doesn't sit on "This doc". */}
        <div className="pointer-events-auto flex items-center gap-5 text-[15px] font-semibold [@media(max-height:560px)]:gap-3 [@media(max-height:560px)]:text-[13px]">
          {docHref ? (
            <Link href={docHref} className={tab === "doc" ? "text-white" : "text-white/60"}>
              This doc
            </Link>
          ) : (
            <span className={tab === "doc" ? "text-white" : "text-white/60"}>This doc</span>
          )}
          {/* "All spools" only once they have a reel made (a first-timer tapped it mid-load and lost their reel) */}
          {(tab === "all" || viewer?.madeReel || items.some((it) => it.reel?.status === "ready")) && (
            <>
              <span className="h-3.5 w-px bg-white/30" />
              <Link
                href="/feed"
                // While reels are being made this opens "Are you sure?" instead of leaving: no page-change spinner
                // (it started on the tap and sat over the pop-up for 8 seconds, since no page change ever came).
                data-no-loader={working && tab !== "all" ? "" : undefined}
                onClick={(e) => {
                  if (!working || tab === "all") return;
                  e.preventDefault();
                  setLeaving("/feed");
                }}
                className={tab === "all" ? "text-white" : "text-white/60"}
              >
                All spools
              </Link>
            </>
          )}
        </div>
        {/* Phones: a way out of the reels, back to the Studio ("/" shows it when signed in). Desktop has the side nav. */}
        <Link
          href="/"
          aria-label="Back to Studio"
          data-no-loader={working ? "" : undefined}
          onClick={(e) => {
            if (!working) return;
            e.preventDefault();
            // Straight to the Studio when signed in ("/" only redirects there, one more wait).
            setLeaving(viewer?.signedIn ? "/studio" : "/");
          }}
          className="pointer-events-auto absolute left-4 top-3 text-white lg:hidden [@media(max-height:560px)]:left-2.5"
          data-testid="feed-home"
        >
          <HomeIcon size={22} />
        </Link>
        <Link href="/studio" aria-label="Studio" className="pointer-events-auto absolute right-4 top-3 text-white [@media(max-height:560px)]:right-2.5">
          <FilterIcon size={20} />
        </Link>
      </div>

      {leaving && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/60 px-6" role="dialog" aria-modal="true" aria-label="Leave while unspooling?" onClick={() => setLeaving(false)} data-testid="leave-confirm">
          <div className="w-full max-w-[320px] rounded-[20px] border border-line bg-surface p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="font-display text-[22px] leading-tight text-ink">Are you sure?</div>
            <p className="mt-2 text-[14.5px] leading-snug text-muted">Your reels are still being made. They&apos;ll keep going, and you&apos;ll find them in your Studio.</p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => setLeaving(false)} className="min-h-[46px] rounded-full bg-thread text-[15px] font-semibold text-paper">
                Stay
              </button>
              {/* A link, so the usual page-change loader shows while the Studio opens; the pop-up closes at once. */}
              <Link href={leaving || "/"} onClick={() => setLeaving(false)} className="flex min-h-[46px] items-center justify-center rounded-full border border-line text-[15px] font-semibold text-ink" data-testid="leave-go">
                Leave
              </Link>
            </div>
          </div>
        </div>
      )}
      <HomeScreenTip />

      {/* Desktop up/down buttons, like TikTok web */}
      <div className="absolute -right-[68px] top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 lg:flex">
        <button
          type="button"
          aria-label="Previous reel"
          disabled={index === 0}
          onClick={() => scrollTo(Math.max(0, index - 1))}
          className="flex h-11 w-11 items-center justify-center border border-line bg-paper text-ink transition-colors hover:border-muted disabled:opacity-30"
        >
          <ChevronUp size={24} />
        </button>
        <button
          type="button"
          aria-label="Next reel"
          disabled={index >= items.length - 1}
          onClick={() => scrollTo(Math.min(items.length - 1, index + 1))}
          className="flex h-11 w-11 items-center justify-center border border-line bg-paper text-ink transition-colors hover:border-muted disabled:opacity-30"
        >
          <ChevronDown size={24} />
        </button>
      </div>

      {paywallItem?.spool && paywallItem.reel && (
        <UnlockSheet
          open={paywallFor !== null}
          onClose={() => {
            dismissedPaywall.current.add(paywallItem.reel!.id);
            setPaywallReason(undefined);
            setPaywallFor(null);
          }}
          reason={paywallReason}
          spool={paywallItem.spool}
          viewer={viewer}
          reel={paywallItem.reel.index}
        />
      )}
      {active?.spool && active.reel && !active.spool.readOnly && <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)} spool={active.spool} reel={active.reel} viewer={viewer} />}
      {active?.spool && <SpoolMoreSheet spool={active.spool} reel={active.reel} viewer={viewer} open={moreOpen} onClose={() => setMoreOpen(false)} onDeleted={onDeleted} />}
    </div>
    </div>
  );
}

/** The first frame of a signed-out preview: a play button over the reel; pressing it plays the 5-second preview. */
function PlayGate({ onPlay }: { onPlay: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        // Inside the tap: phones only allow the voice and music to start from a tap.
        unlockVoice();
        unlockReelAudio();
        onPlay();
      }}
      aria-label="Play your reel"
      // One pill low in the frame, between the picture and the captions: a big round button in the middle sat right on
      // the hook's picture (the stopwatch, the heart), the one thing the first frame has to show.
      className="absolute inset-0 z-40 cursor-pointer bg-black/10"
      data-no-press
      data-testid="play-gate"
    >
      <span className="absolute left-1/2 top-[59%] flex -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full bg-black/65 py-1.5 pl-1.5 pr-4 text-[15px] font-semibold text-white shadow-[0_10px_30px_rgba(0,0,0,.35)] backdrop-blur-[2px]">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-thread pl-0.5 text-[#08110e]">
          <PlayIcon size={20} />
        </span>
        Your reel is ready. Tap to play
      </span>
    </button>
  );
}

/** The signed-out reel after its preview: held on its frame, every tap on it goes to the sign-up (never plays on). */
function KeepWatching({ onTap }: { onTap: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      aria-label="Sign up free to keep watching"
      className="absolute inset-0 z-40 cursor-pointer bg-black/25"
      data-no-press
      data-testid="keep-watching"
    >
      <span className="absolute left-1/2 top-[59%] flex -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full bg-thread py-1.5 pl-1.5 pr-4 text-[15px] font-semibold text-[#08110e] shadow-[0_10px_30px_rgba(0,0,0,.35)]">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#08110e] pl-0.5 text-thread">
          <PlayIcon size={20} />
        </span>
        Sign up free to keep watching
      </span>
    </button>
  );
}

/** Is reel `i` inside the on-screen span [first, last]? */
const inSpan = (i: number, sp: readonly [number, number]) => i >= sp[0] && i <= sp[1];

/** The phone's bottom safe area in px (the home indicator strip), kept up to date on rotation. */
function useSafeBottom() {
  const [px, setPx] = useState(0);
  useEffect(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);
    let raf = 0;
    const read = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setPx(Math.round(probe.getBoundingClientRect().height)));
    };
    read();
    window.addEventListener("resize", read);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", read);
      probe.remove();
    };
  }, []);
  return px;
}
