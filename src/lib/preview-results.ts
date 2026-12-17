import "server-only";
import { parseDevice } from "./device";
import { excludedFromResults } from "./experiments";
import { adminClient } from "./supabase/admin";

// The signed-out preview's before vs after (owner's call, Dec 15 2026: shipped to everyone, no A/B split). The launch is
// app_settings.play_preview_launched_at (the deploy that shipped it). The same length of time on each side of it, up to
// 7 days each, and for each side the signed-out uploaders of that window and how far they got:
// uploaded → reached the play pill → tapped play → saw the sign-up sheet → signed up → watched reel 1 → paywall → trial.
//
// A person is a browser (the visitor cookie). "Signed out" means they uploaded before any account of theirs existed.
// Each step needs the one before it, and only counts inside that side's window (the "before" side stops at the launch,
// so nothing the new screen did leaks into it). The owner, owner test accounts and bots are left out.
//
// Before the launch there was no "tapped play" event: tapping the pill opened the sign-up sheet at once, so a sign-up
// sheet after the pill stands for the tap there. "Reached the pill" is reel 1 on screen and playable (reel_viewed 1)
// while signed out, on both sides. "Watched reel 1" is reel 1 on screen after the account exists: reel_played (the new
// screen carries on in place) or reel_viewed (the page reload after sign-up, which is what happened before).

export const PREVIEW_MIN_UPLOADERS = 30;
const DAY_MS = 864e5;
const MAX_SIDE_MS = 7 * DAY_MS;

export type PreviewSide = {
  from: string;
  to: string;
  uploaded: number;
  reachedPill: number;
  tappedPlay: number;
  sawSignup: number;
  signedUp: number;
  watchedReelOne: number;
  sawPaywall: number;
  startedTrial: number;
  /** Saw the sign-up sheet and never made an account in the window. */
  leftAtSignup: number;
  /** From reaching the play pill to the account existing, median, in seconds. */
  medianSignupSec: number | null;
};
export type PreviewCompare = {
  launchedAt: string | null;
  /** Length of each side, in days (the time since the launch, at most 7). */
  days: number;
  before: PreviewSide | null;
  after: PreviewSide | null;
  tooEarly: boolean;
  note: string;
};

type Visit = { visitor_id: string; user_id: string | null; email: string | null; user_agent: string | null; started_at: string; events: { t: number; name: string; detail?: string }[] };
type Ev = { at: number; name: string; detail?: string };

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export async function launchedAt(): Promise<string | null> {
  const { data, error } = await adminClient().from("app_settings").select("play_preview_launched_at").eq("id", true).maybeSingle<{ play_preview_launched_at: string | null }>();
  if (error) console.error("[preview-results] launch read failed", error);
  return data?.play_preview_launched_at ?? null;
}

export async function previewCompare(now = Date.now()): Promise<PreviewCompare> {
  const launch = await launchedAt();
  if (!launch) return { launchedAt: null, days: 0, before: null, after: null, tooEarly: true, note: "The launch time isn't recorded yet." };
  const L0 = Date.parse(launch);
  const afterEnd = Math.min(now, L0 + MAX_SIDE_MS);
  const span = Math.max(0, afterEnd - L0);
  const beforeStart = L0 - span;
  const db = adminClient();

  // A visit can run for hours, so start a day early and place each event by its own time.
  const visits: Visit[] = [];
  for (let page = 0; page < 20; page++) {
    const { data, error } = await db
      .from("visits")
      .select("visitor_id,user_id,email,user_agent,started_at,events")
      .gte("started_at", new Date(beforeStart - DAY_MS).toISOString())
      .order("started_at")
      .range(page * 1000, page * 1000 + 999);
    if (error) {
      console.error("[preview-results] visits read failed", error);
      break;
    }
    visits.push(...((data ?? []) as Visit[]));
    if (!data || data.length < 1000) break;
  }
  const byVisitor = new Map<string, Visit[]>();
  for (const v of visits) byVisitor.set(v.visitor_id, [...(byVisitor.get(v.visitor_id) ?? []), v]);

  const userIds = [...new Set(visits.map((v) => v.user_id).filter((x): x is string => Boolean(x)))];
  const profiles = new Map<string, { email: string | null; created: number }>();
  const trials = new Map<string, number[]>();
  for (let i = 0; i < userIds.length; i += 150) {
    const ids = userIds.slice(i, i + 150);
    const [p, t] = await Promise.all([db.from("profiles").select("id,email,created_at").in("id", ids), db.from("trial_users").select("user_id,created_at").in("user_id", ids)]);
    for (const r of (p.data ?? []) as { id: string; email: string | null; created_at: string }[]) profiles.set(r.id, { email: r.email, created: Date.parse(r.created_at) });
    for (const r of (t.data ?? []) as { user_id: string; created_at: string }[]) trials.set(r.user_id, [...(trials.get(r.user_id) ?? []), Date.parse(r.created_at)]);
  }

  const empty = (from: number, to: number): PreviewSide => ({ from: new Date(from).toISOString(), to: new Date(to).toISOString(), uploaded: 0, reachedPill: 0, tappedPlay: 0, sawSignup: 0, signedUp: 0, watchedReelOne: 0, sawPaywall: 0, startedTrial: 0, leftAtSignup: 0, medianSignupSec: null });
  const before = empty(beforeStart, L0);
  const after = empty(L0, afterEnd);
  const waits: { before: number[]; after: number[] } = { before: [], after: [] };

  for (const vs of byVisitor.values()) {
    const users = [...new Set(vs.map((v) => v.user_id).filter((x): x is string => Boolean(x)))];
    const accounts = users.map((u) => profiles.get(u)).filter((x): x is { email: string | null; created: number } => Boolean(x));
    if (vs.some((v) => excludedFromResults(v.email)) || accounts.some((a) => excludedFromResults(a.email))) continue;
    if (vs.every((v) => v.user_agent && parseDevice(v.user_agent).kind === "Bot")) continue;
    const accountAt = accounts.length ? Math.min(...accounts.map((a) => a.created)) : Infinity;
    const evs: Ev[] = vs.flatMap((v) => v.events.map((e) => ({ at: Date.parse(v.started_at) + (e.t || 0), name: e.name, detail: e.detail }))).sort((a, b) => a.at - b.at);
    // Their first upload while signed out, inside one of the two windows.
    const up = evs.find((e) => e.name === "upload_started" && e.at < accountAt && e.at >= beforeStart && e.at < afterEnd);
    if (!up) continue;
    const isAfter = up.at >= L0;
    const side = isAfter ? after : before;
    const end = isAfter ? afterEnd : L0;
    const inWin = (e: Ev) => e.at >= up.at && e.at <= end;
    const signedOut = (e: Ev) => inWin(e) && e.at < accountAt;
    const signedIn = (e: Ev) => inWin(e) && e.at >= accountAt;
    side.uploaded++;
    const pill = evs.find((e) => signedOut(e) && e.name === "reel_viewed" && e.detail === "1");
    if (!pill) continue;
    side.reachedPill++;
    const tap = evs.find((e) => signedOut(e) && e.at >= pill.at && (e.name === "play_tapped" || (!isAfter && e.name === "signup_shown")));
    if (!tap) continue;
    side.tappedPlay++;
    const sheet = evs.find((e) => signedOut(e) && e.at >= tap.at && e.name === "signup_shown");
    if (!sheet) continue;
    side.sawSignup++;
    const joined = accountAt >= up.at && accountAt <= end;
    if (!joined) {
      side.leftAtSignup++;
      continue;
    }
    side.signedUp++;
    (isAfter ? waits.after : waits.before).push((accountAt - pill.at) / 1000);
    if (!evs.some((e) => signedIn(e) && (e.name === "reel_played" || e.name === "reel_viewed") && e.detail === "1")) continue;
    side.watchedReelOne++;
    if (!evs.some((e) => signedIn(e) && e.name === "paywall_shown" && !(e.detail ?? "").startsWith("free"))) continue;
    side.sawPaywall++;
    if (users.some((u) => (trials.get(u) ?? []).some((t) => t >= accountAt && t <= end))) side.startedTrial++;
  }
  before.medianSignupSec = median(waits.before);
  after.medianSignupSec = median(waits.after);

  const tooEarly = after.uploaded < PREVIEW_MIN_UPLOADERS;
  const r = (s: PreviewSide) => (s.uploaded ? s.signedUp / s.uploaded : 0);
  const pts = Math.round((r(after) - r(before)) * 100);
  const note = tooEarly
    ? `Too early: ${after.uploaded} of about ${PREVIEW_MIN_UPLOADERS} signed-out uploaders since the launch.`
    : `Signed up per signed-out uploader: before ${Math.round(r(before) * 100)}%, after ${Math.round(r(after) * 100)}% (${pts >= 0 ? "+" : ""}${pts} points). A before/after, not a split test: other changes in the same days count too.`;
  return { launchedAt: launch, days: Math.round((span / DAY_MS) * 10) / 10, before, after, tooEarly, note };
}
