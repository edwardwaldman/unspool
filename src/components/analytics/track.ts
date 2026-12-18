"use client";

// Visit log for the owner panel: pages and key actions, batched and sent with sendBeacon to /api/track.
// One visit per tab session (sessionStorage); the server sets the long-lived visitor cookie.

export type TrackName =
  | "starter_topic"
  | "push_enabled"
  | "push_denied"
  | "push_disabled"
  | "push_card_dismissed"
  | "push_popup_shown"
  | "scroll_demo"
  | "demo_click"
  | "cue_tap"
  | "game_daily_done"
  | "game_open"
  | "follow_tiktok"
  | "refresh_shown"
  | "refresh_answered"
  | "refresh_rewatch"
  | "style_upsell_shown"
  | "style_upsell_tapped"
  | "plans_opened"
  | "plan_picked"
  | "unlock_bar_shown"
  | "unlock_bar_tapped"
  /** Opened someone's invite link, /i/<code> (detail: the code). */
  | "referral_link_opened"
  /** The invite card saw a referral reward this browser hadn't shown yet (detail: rewards in all, inviter + invited). */
  | "referral_rewarded"
  /** First exposure to an A/B test: "key:variant" (once per visitor, from /api/exp). */
  | "exp"
  | "open"
  | "page"
  | "upload_started"
  | "upload_done"
  | "upload_queued"
  | "signup_shown"
  | "signup_closed"
  | "signup_done"
  | "login_shown"
  | "login"
  | "auth_social"
  | "checkout_clicked"
  | "checkout_cancelled"
  | "checkout_reason"
  | "checkout_retry"
  /** "Ask a parent to pay" (lib/parent-pay.ts): offered after a "No card" answer, a link made, a link shared (detail: how). */
  | "parent_pay_offered"
  | "parent_pay_link"
  | "parent_pay_shared"
  | "paywall_shown"
  | "paywall_closed"
  | "demo_gate"
  | "watch_demo"
  | "reel_viewed"
  /** A reel actually playing (past its first second, not the signed-out 5-second preview): detail is the reel number. */
  | "reel_played"
  /** A reel watched to its end (detail: the reel number), and its quiz answered (detail: "reel:1" right, "reel:0"
   * wrong): together, the retention page's "activated" (lib/retention.ts). */
  | "reel_completed"
  | "quiz_answered"
  /** Back in this tab after RETURN_GAP_MS away (detail: whole minutes since the visit began). Added by track() itself. */
  | "return_visit"
  /** Signed-out preview: tapped "Your reel is ready. Tap to play" (detail: reel number). */
  | "play_tapped"
  /** Signed-out preview: the 5 seconds ran out and the reel paused for the sign-up sheet. */
  | "preview_paused"
  /** Signed-out preview: tapped "Sign up free to keep watching" on the paused reel. */
  | "preview_signup_tapped"
  | "loading_back_asked"
  | "loading_back_stay"
  | "loading_back_leave"
  | "loading_shown"
  | "loading_left"
  | "loading_done"
  | "game_start"
  | "game_over"
  | "share_opened"
  | "share_copied"
  | "share_native"
  | "share_app"
  | "share_prompt_shown"
  | "share_prompt_tapped"
  | "keep_scrolling_shown"
  | "keep_scrolling_signup"
  | "keep_scrolling_skip"
  /**
   * The end-of-reel quiz, answered (detail: "3 right +2.4s wait 7s") or its answer shown with nothing picked, by "Show
   * answer" or the timer ("3 tap +1.1s wait 7s", "3 timer wait 1.5s"): src/lib/quiz-wait.ts quizEventDetail.
   */
  | "quiz_answered"
  | "quiz_revealed"
  | "idle"
  | "close";

type Event = { t: number; name: TrackName; detail?: string };
/** `last`: when this tab last did something (ms), to see a return after a break. */
type Visit = { id: string; start: number; landing: string; referrer: string; last?: number };

/** Where the visit started: the path, plus utm_source when a tagged link was used (e.g. /go?utm_source=tiktok).
 * Only utm_source is kept: other query strings can carry private codes (password resets, sign-in links). */
function landingPath() {
  const src = new URLSearchParams(location.search).get("utm_source");
  const clean = src?.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  return clean ? `${location.pathname}?utm_source=${clean}` : location.pathname;
}

const KEY = "unspool_visit";
const MAX_BATCH = 40;
/** Away this long, the next thing done in the same tab is a return visit (the usual 30-minute session break). */
const RETURN_GAP_MS = 30 * 60_000;
let visit: Visit | null = null;
let savedAt = 0;
const queue: Event[] = [];

function save(v: Visit) {
  savedAt = Date.now();
  try {
    sessionStorage.setItem(KEY, JSON.stringify(v));
  } catch {}
}

/** This tab's visit, started on first use. */
function current(): Visit | null {
  if (typeof window === "undefined") return null;
  if (visit) return visit;
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Visit | null;
    if (saved?.id && typeof saved.start === "number") return (visit = saved);
  } catch {
    // Private mode or blocked storage: a visit per page load is fine.
  }
  const start = Date.now();
  visit = { id: crypto.randomUUID(), start, landing: landingPath(), referrer: referrerOrigin(), last: start };
  save(visit);
  queue.push({ t: 0, name: "open" });
  return visit;
}

/** Record one event. Cheap: it's queued and sent in batches. */
export function track(name: TrackName, detail?: string | number) {
  const v = current();
  if (!v) return;
  const now = Date.now();
  // Back in a tab left open (or reloaded) after a break: the visit carries on, so the return is marked, with its real
  // time, for the retention page. Idling, closing and a tab loading out of sight aren't someone coming back.
  if (name !== "idle" && name !== "close" && document.visibilityState !== "hidden") {
    if (v.last !== undefined && now - v.last >= RETURN_GAP_MS) queue.push({ t: now - v.start, name: "return_visit", detail: String(Math.floor((now - v.start) / 60_000)) });
    v.last = now;
    if (now - savedAt > 60_000) save(v);
  }
  queue.push({ t: now - v.start, name, ...(detail !== undefined ? { detail: String(detail).slice(0, 160) } : {}) });
  if (queue.length >= MAX_BATCH || name === "close") flush();
}

/** Send what's queued. sendBeacon survives the page closing; fetch keepalive is the fallback. */
export function flush() {
  const v = current();
  if (!v || !queue.length) return;
  const events = queue.splice(0, MAX_BATCH);
  const body = JSON.stringify({ visit: v.id, landing: v.landing, referrer: v.referrer, duration: Date.now() - v.start, events });
  const sent = navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }));
  if (!sent) void fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => undefined);
  if (queue.length) flush();
}

/**
 * Where the visit came from, as an origin only ("https://www.google.com"): a full referrer URL can carry another
 * site's private path and query string (a search, a reset link, a session id), which the visit log kept for 90 days.
 */
function referrerOrigin() {
  try {
    return document.referrer ? new URL(document.referrer).origin.slice(0, 300) : "";
  } catch {
    return "";
  }
}
