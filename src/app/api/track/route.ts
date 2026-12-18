import { cookies, headers } from "next/headers";
import { supabaseConfigured } from "@/lib/config";
import { claimRate } from "@/lib/rate";
import { adminClient } from "@/lib/supabase/admin";
import { clientIpHash, getViewer } from "@/lib/viewer";
import { VISITOR_COOKIE } from "@/lib/experiments";

export const dynamic = "force-dynamic";

// The visit log behind the owner panel's "What people did". The browser only sends a visit id and its
// events; who the user is, the IP and the country always come from the server.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAMES = new Set([
  "open", "page", "upload_started", "upload_done", "upload_queued", "signup_shown", "signup_closed", "signup_done", "login_shown", "login", "auth_social",
  "checkout_clicked", "checkout_cancelled", "checkout_reason", "checkout_retry", "parent_pay_offered", "parent_pay_link", "parent_pay_shared", "paywall_shown", "paywall_closed", "demo_gate", "watch_demo", "reel_viewed", "reel_played", "play_tapped", "preview_paused", "preview_signup_tapped", "loading_shown", "loading_left", "loading_done", "loading_back_asked", "loading_back_stay", "loading_back_leave", "game_start", "game_over", "share_opened", "share_copied", "share_native", "share_app", "share_prompt_shown", "share_prompt_tapped", "keep_scrolling_shown", "keep_scrolling_signup", "keep_scrolling_skip", "starter_topic", "push_enabled", "push_denied", "push_disabled", "push_card_dismissed", "push_popup_shown", "scroll_demo", "demo_click", "cue_tap", "game_daily_done", "game_open", "follow_tiktok", "refresh_shown", "refresh_answered", "refresh_rewatch", "style_upsell_shown", "style_upsell_tapped", "plans_opened", "plan_picked", "unlock_bar_shown", "unlock_bar_tapped", "exp", "idle", "close",
]);
// Invite links (src/lib/referral.ts): opened, and a reward first shown. Its own line, so lists added to above merge.
for (const name of ["referral_link_opened", "referral_rewarded"]) NAMES.add(name);
const MAX_BODY = 16_384;
const MAX_BATCH = 50;
// The end-of-reel quiz (src/lib/quiz-wait.ts quizEventDetail): answered, or its answer shown by "Show answer" or the timer.
// Their own line, so names added to the list above merge.
for (const name of ["quiz_answered", "quiz_revealed"]) NAMES.add(name);
/** Events kept per visit; the rest are dropped (in SQL, so parallel beacons can't overshoot). */
const MAX_EVENTS = 300;
const DAY_MS = 864e5;
// For the owner's retention page (lib/retention.ts): a reel watched to its end, a quiz answered (detail "reel:1" right,
// "reel:0" wrong), and a return to a tab left open (detail: minutes since the visit began, as event times stop at a
// day). On their own line so the list above can grow in other changes without a conflict.
for (const name of ["reel_completed", "quiz_answered", "return_visit"]) NAMES.add(name);

const noContent = () => new Response(null, { status: 204 });

export async function POST(req: Request) {
  if (!supabaseConfigured) return noContent();
  const text = await req.text().catch(() => "");
  if (!text || text.length > MAX_BODY) return noContent();
  let body: { visit?: unknown; landing?: unknown; referrer?: unknown; duration?: unknown; events?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return noContent();
  }
  if (typeof body.visit !== "string" || !UUID.test(body.visit) || !Array.isArray(body.events)) return noContent();
  const str = (v: unknown, n: number) => (typeof v === "string" && v ? v.slice(0, n) : null);
  const events = body.events
    .slice(0, MAX_BATCH)
    .filter((e): e is { t: unknown; name: string; detail?: unknown } => Boolean(e) && typeof e === "object" && NAMES.has((e as { name?: string }).name ?? ""))
    .map((e) => {
      const t = Math.round(Math.min(DAY_MS, Math.max(0, Number(e.t) || 0)));
      const detail = e.name === "page" ? payPath(str(e.detail, 160)) : str(e.detail, 160);
      return detail ? { t, name: e.name, detail } : { t, name: e.name };
    });
  if (!events.length) return noContent();
  // Anyone can post here without an account: a network gets 240 batches an hour (a busy school's worth of real
  // visitors), so a script can't fill the visit log (and the owner panel that loads it) with fake rows.
  if ((await claimRate(`track:${await clientIpHash()}`, 240, 3600)) !== true) return noContent();

  // Everyone is logged, the owner included (as on MyFullRides), so the panel shows your own trail and IP too.
  const viewer = await getViewer();

  const jar = await cookies();
  let visitor = jar.get(VISITOR_COOKIE)?.value;
  if (!visitor || !UUID.test(visitor)) {
    visitor = crypto.randomUUID();
    jar.set(VISITOR_COOKIE, visitor, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 864e2 });
  }
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
  const { error } = await adminClient().rpc("track_visit", {
    p_id: body.visit,
    p_visitor: visitor,
    p_user_id: viewer.userId,
    p_email: viewer.email,
    p_ip: ip?.slice(0, 64) ?? null,
    p_country: str(h.get("x-vercel-ip-country"), 8),
    p_user_agent: str(h.get("user-agent"), 300),
    // Origin only, whatever the browser sends (old tabs still send full URLs).
    p_referrer: originOf(body.referrer),
    p_landing: payPath(str(body.landing, 200)),
    p_events: events,
    p_duration_ms: Math.round(Math.min(DAY_MS, Math.max(0, Number(body.duration) || 0))),
    p_max: MAX_EVENTS,
  });
  if (error) console.error("[track] track_visit failed", error);
  return noContent();
}

/** A payer's link (/pay/<code>, lib/parent-pay.ts) opens someone's checkout: the visit log keeps the page, never its code. */
function payPath(path: string | null): string | null {
  return path && /^\/pay\/(?!done(?:[/?#]|$))[^/?#]+/.test(path) ? path.replace(/^\/pay\/[^/?#]+/, "/pay/[link]") : path;
}

function originOf(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  try {
    const o = new URL(v).origin;
    return o === "null" ? null : o.slice(0, 300);
  } catch {
    return null;
  }
}
