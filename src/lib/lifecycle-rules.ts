// Who gets a lifecycle email, and when: pure functions only (no database, no email, no server-only imports), so
// scripts/lifecycle-test.mts can check every rule offline. The daily cleanup cron (src/lib/lifecycle.ts) loads the
// facts, asks planLifecycle() who qualifies, claims each email in the database and only then sends it. Nothing here
// runs unless public.app_settings.lifecycle_emails is on (off by default).
//
// Two emails bring students back:
// - "Your reels are waiting": a document made 24 to 48 hours before the send, with fewer than half of its reels
//   watched. Once per document.
// - "Pick up where you left off": no visit for 3 days. Once per account per 14 days, and at most twice until they visit
//   again. It links straight to their latest document.
// A third, exam-season letter (January mocks, AP exams in May), is a template only: nothing selects or schedules it.
// Across all kinds, an account gets at most one lifecycle email in any 3 days.

const HOUR = 3_600_000;

export type LifecycleKind = "reels_waiting" | "pick_up" | "exam_season";

/** The send window, in the recipient's time zone when we know it, else in UTC: 14:00 to 20:00. Owner's call. */
export const SEND_WINDOW = { startHour: 14, endHour: 20 } as const;
/** At most one lifecycle email per account in this many hours, whatever the kind. */
export const ANY_KIND_GAP_HOURS = 3 * 24;
export const REELS_WAITING = { minAgeHours: 24, maxAgeHours: 48 } as const;
export const PICK_UP = {
  /** No visit for this long first. */
  idleHours: 3 * 24,
  /** At most one "pick up" per account in this many hours. */
  gapHours: 14 * 24,
  /** At most this many "pick up" emails since the account's last visit. */
  maxSinceVisit: 2,
  /** The visit log is kept 90 days (cleanup cron): past that we can't tell when they last came, so we don't write. */
  maxIdleHours: 90 * 24,
} as const;

/** One document, as the email needs it: its real title and reel counts, and how far its owner got. */
export type DocFacts = {
  id: string;
  title: string | null;
  createdAt: string;
  /** Reels the plan made for it (documents.reel_count, else its reel rows). */
  reelCount: number;
  /** Reels made and ready to watch now. */
  readyReels: number;
  /** Reels its owner watched (reel_progress), or the furthest one opened (documents.reached_reel) if that's more. */
  watched: number;
};

/** A lifecycle email already claimed for this account (public.lifecycle_emails). */
export type SentFacts = { kind: LifecycleKind; sendAt: string; documentId: string | null };

export type AccountFacts = {
  userId: string;
  /** The account's current, valid address (auth.users), or null. */
  email: string | null;
  confirmed: boolean;
  banned: boolean;
  /** The address is in public.email_unsubscribes. */
  unsubscribed: boolean;
  /** The owner or an owner test account (excludedFromResults, as the other emails use). */
  excluded: boolean;
  /** IANA time zone, when known (profiles.time_zone). */
  timeZone: string | null;
  /**
   * The latest signed-in visit (public.visits.last_seen_at, kept 90 days), moved later by a document they made or a
   * reel of theirs they watched since (the visit log can miss visits), or null when the visit log has none.
   */
  lastSeenAt: string | null;
  /** Ready documents (not test mode), newest first. */
  docs: DocFacts[];
  sent: SentFacts[];
};

export type PlannedEmail = {
  userId: string;
  email: string;
  kind: Exclude<LifecycleKind, "exam_season">;
  /** Unique per email in public.lifecycle_emails: the claim that makes concurrent runs send once. */
  dedupeKey: string;
  doc: DocFacts;
  sendAt: Date;
  /** For the claim (claim_lifecycle_email), which checks the same limits again inside one transaction. */
  kindGapHours: number;
  kindSince: string | null;
  kindMax: number | null;
};

export type SkipReason = "no_address" | "apple_relay" | "unconfirmed" | "banned" | "unsubscribed" | "excluded" | "recently_emailed" | "nothing_due";

/**
 * Apple's Hide My Email relay only forwards mail from sending domains registered in the owner's Apple Developer account
 * (Sign in with Apple for Email Communication, email sources); anything else bounces, and bounces hurt unspool.cc's
 * sending reputation for everyone. Until the owner registers the domain with Apple, these addresses are skipped. Relay
 * addresses end in @privaterelay.appleid.com or, newer ones, @private.icloud.com. Plain @icloud.com addresses are
 * people's own inboxes and are not skipped.
 */
export const isAppleRelay = (email: string) => /@(privaterelay\.appleid\.com|private\.icloud\.com)$/i.test(email.trim());

/** Why this account gets no lifecycle email at all, or null when its address may be written to. */
export function addressSkip(a: AccountFacts): SkipReason | null {
  if (!a.email) return "no_address";
  if (a.excluded) return "excluded";
  if (isAppleRelay(a.email)) return "apple_relay";
  if (!a.confirmed) return "unconfirmed";
  if (a.banned) return "banned";
  if (a.unsubscribed) return "unsubscribed";
  return null;
}

const zoneFormats = new Map<string, Intl.DateTimeFormat | null>();
/** A formatter for the zone's wall-clock hour and minute, or null for a zone this runtime doesn't know. */
function zoneFormat(timeZone: string): Intl.DateTimeFormat | null {
  if (!zoneFormats.has(timeZone)) {
    let f: Intl.DateTimeFormat | null = null;
    try {
      f = new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" });
    } catch {
      f = null;
    }
    zoneFormats.set(timeZone, f);
  }
  return zoneFormats.get(timeZone)!;
}

/** The zone to use: the recipient's when it's a real IANA zone, else UTC. */
export const windowZone = (timeZone: string | null | undefined) => (timeZone && zoneFormat(timeZone) ? timeZone : "UTC");

/** Minutes since local midnight in that zone. */
function localMinutes(at: Date, timeZone: string) {
  const parts = zoneFormat(timeZone)!.formatToParts(at);
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  const minute = Number(parts.find((p) => p.type === "minute")?.value);
  return hour * 60 + minute;
}

/** Whether this moment is inside the send window, in the recipient's zone if known, else UTC. */
export function inSendWindow(at: Date, timeZone?: string | null) {
  const m = localMinutes(at, windowZone(timeZone));
  return m >= SEND_WINDOW.startHour * 60 && m < SEND_WINDOW.endHour * 60;
}

const QUARTER = 15 * 60_000;
/**
 * When an email may go out: now if that's inside the recipient's window, else the next start of it. Every time zone's
 * offset is a whole number of quarter hours, so stepping through quarter hours of UTC finds the local window's start
 * exactly, through daylight-saving changes too.
 */
export function sendTimeFor(now: Date, timeZone?: string | null): Date {
  const zone = windowZone(timeZone);
  if (inSendWindow(now, zone)) return now;
  let t = Math.ceil(now.getTime() / QUARTER) * QUARTER;
  for (let i = 0; i < 4 * 50; i++, t += QUARTER) if (inSendWindow(new Date(t), zone)) return new Date(t);
  return now; // unreachable: every zone's window comes round within a day
}

/** Lifecycle emails of any kind within the gap either side of this send. */
export function recentlyEmailed(sent: SentFacts[], sendAt: Date) {
  return sent.some((s) => Math.abs(Date.parse(s.sendAt) - sendAt.getTime()) < ANY_KIND_GAP_HOURS * HOUR);
}

/** The document a "Your reels are waiting" email would be about, or null. The newest, if several qualify. */
export function reelsWaitingDoc(a: AccountFacts, sendAt: Date): DocFacts | null {
  const at = sendAt.getTime();
  for (const d of a.docs) {
    const age = at - Date.parse(d.createdAt);
    if (!(age >= REELS_WAITING.minAgeHours * HOUR && age < REELS_WAITING.maxAgeHours * HOUR)) continue;
    if (d.reelCount < 1 || d.readyReels < 1) continue;
    // Fewer than half watched. watched counts only what we saw (signed in), so it can be low, never high.
    if (d.watched * 2 >= d.reelCount) continue;
    if (a.sent.some((s) => s.kind === "reels_waiting" && s.documentId === d.id)) continue;
    return d;
  }
  return null;
}

/** "Pick up" emails sent since the account's last visit (only those count toward the cap of two). */
const pickUpsSince = (a: AccountFacts, since: number) => a.sent.filter((s) => s.kind === "pick_up" && Date.parse(s.sendAt) > since).length;

/** The document a "Pick up where you left off" email would link to (their latest), or null. */
export function pickUpDoc(a: AccountFacts, sendAt: Date): DocFacts | null {
  if (!a.lastSeenAt) return null;
  const at = sendAt.getTime(), seen = Date.parse(a.lastSeenAt);
  if (!Number.isFinite(seen)) return null;
  const idle = at - seen;
  if (idle < PICK_UP.idleHours * HOUR || idle > PICK_UP.maxIdleHours * HOUR) return null;
  if (a.sent.some((s) => s.kind === "pick_up" && Math.abs(Date.parse(s.sendAt) - at) < PICK_UP.gapHours * HOUR)) return null;
  if (pickUpsSince(a, seen) >= PICK_UP.maxSinceVisit) return null;
  const latest = a.docs[0];
  return latest && latest.readyReels >= 1 ? latest : null;
}

const day = (d: Date) => d.toISOString().slice(0, 10);

/** What this account should get on this run (at most one email), or why nothing. */
export function planFor(a: AccountFacts, now: Date): PlannedEmail | SkipReason {
  const skip = addressSkip(a);
  if (skip) return skip;
  const sendAt = sendTimeFor(now, a.timeZone);
  if (recentlyEmailed(a.sent, sendAt)) return "recently_emailed";
  const base = { userId: a.userId, email: a.email!, sendAt };
  const waiting = reelsWaitingDoc(a, sendAt);
  if (waiting) return { ...base, kind: "reels_waiting", dedupeKey: `reels_waiting:${waiting.id}`, doc: waiting, kindGapHours: 0, kindSince: null, kindMax: null };
  const back = pickUpDoc(a, sendAt);
  if (back) return { ...base, kind: "pick_up", dedupeKey: `pick_up:${a.userId}:${day(sendAt)}`, doc: back, kindGapHours: PICK_UP.gapHours, kindSince: a.lastSeenAt, kindMax: PICK_UP.maxSinceVisit };
  return "nothing_due";
}

/**
 * Every account's email for this run, at most one each: the time-bound "reels waiting" ones first (their window passes),
 * then "pick up", the most recently active first. `max` caps the run (Resend allows a few requests a second).
 */
export function planLifecycle(accounts: AccountFacts[], now: Date, max = Infinity) {
  const planned: PlannedEmail[] = [];
  const skipped: Partial<Record<SkipReason, number>> = {};
  for (const a of accounts) {
    const p = planFor(a, now);
    if (typeof p === "string") skipped[p] = (skipped[p] ?? 0) + 1;
    else planned.push(p);
  }
  const lastSeen = new Map(accounts.map((a) => [a.userId, Date.parse(a.lastSeenAt ?? "") || 0]));
  const seen = (p: PlannedEmail) => lastSeen.get(p.userId) ?? 0;
  planned.sort((x, y) => (x.kind === y.kind ? (x.kind === "pick_up" ? seen(y) - seen(x) : y.doc.createdAt.localeCompare(x.doc.createdAt)) : x.kind === "reels_waiting" ? -1 : 1));
  return { planned: planned.slice(0, max), skipped, overCap: Math.max(0, planned.length - max) };
}

/**
 * Which exam-season letter fits a date (UTC): January mocks through January, AP exams from mid-April to mid-May, else
 * none. A template helper only: nothing calls it on a schedule.
 */
export function examSeasonFor(date: Date): "mocks" | "ap" | null {
  const m = date.getUTCMonth() + 1, d = date.getUTCDate();
  if (m === 1) return "mocks";
  if ((m === 4 && d >= 15) || (m === 5 && d <= 15)) return "ap";
  return null;
}

