import { paidVisitKinds, signupVisitIds, withSignupStep, type CompletedCheckout, type CreditVisit } from "@/components/analytics/visit-credit";
import { parseDevice } from "./device";
import { excludedFromResults } from "./experiments";
import { socialAttribution } from "./social-attribution";
import { cameFrom } from "./signup-source";
import { isOwnerEmail } from "./owner";
import { adminClient } from "./supabase/admin";

// The owner panel's reading of the visit log (see /api/track): what people did, which accounts share
// an address, and where visitors who never signed up stopped.

export type VisitEvent = { t: number; name: string; detail?: string };
type VisitRow = {
  id: string;
  visitor_id: string;
  user_id: string | null;
  email: string | null;
  ip: string | null;
  country: string | null;
  user_agent: string | null;
  referrer: string | null;
  landing: string | null;
  started_at: string;
  last_seen_at: string;
  duration_ms: number;
  events: VisitEvent[];
  signed_up: boolean;
  checkout: boolean;
  /** Worked out on read (creditVisits): the kind of checkout completed in this visit ("trial", "subscription", "topup"). */
  paid?: string | null;
};

/** A visit shorter than this, on one page with nothing done, "left at once". */
const BOUNCE_MS = 10_000;
const RECENT = 80;
const COLS = "id,visitor_id,user_id,email,ip,country,user_agent,referrer,landing,started_at,last_seen_at,duration_ms,events,signed_up,checkout";
/** Events that are not something the visitor did. */
const PASSIVE = new Set(["open", "page", "idle", "close"]);
/** Rows per request: PostgREST's usual max-rows (Supabase's default), so no page comes back cut short. */
const PAGE = 1000;
/** Pages requested at once. */
const PARALLEL = 4;
/**
 * The most visits the cards read, newest first: past it the oldest are left out, and `coverage` says from when the
 * cards count (the 90-day window held about 3,000 rows in mid-December 2026). The chart then reads light rows of its own.
 */
const MAX_VISITS = 30_000;
const MAX_CHART_ROWS = 150_000;
const isBot = (v: { user_agent: string | null }) => parseDevice(v.user_agent).kind === "Bot";

/** Saw the offer: the pricing page, a paywall, or an upgrade button. */
const sawPricing = (v: VisitRow) =>
  v.events.some((e) => (e.name === "page" && /^\/(pricing|upgrade)/.test(e.detail ?? "")) || e.name === "checkout_clicked" || e.name === "demo_gate" || e.name === "paywall_shown");
const has = (v: VisitRow, name: string) => v.events.some((e) => e.name === name);
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

type Stop = "closed_signup" | "ignored_signup" | "uploaded_left" | "sat_still" | "looked_left";
const STOP_LABELS: Record<Stop, string> = {
  closed_signup: "Asked for an account & closed it",
  ignored_signup: "Asked for an account & never answered",
  uploaded_left: "Uploaded, then left",
  sat_still: "Sat on the first screen, touching nothing",
  looked_left: "Looked around and left",
};

function stopOf(v: VisitRow): Stop {
  if (has(v, "signup_shown") && has(v, "signup_closed")) return "closed_signup";
  if (has(v, "signup_shown")) return "ignored_signup";
  if (has(v, "upload_started")) return "uploaded_left";
  const pages = v.events.filter((e) => e.name === "page").length;
  if (pages <= 1 && v.events.every((e) => PASSIVE.has(e.name)) && has(v, "idle")) return "sat_still";
  return "looked_left";
}

/** The last few things a visitor did before leaving, as event names. */
const leadIn = (v: VisitRow) =>
  v.events
    .filter((e) => e.name !== "close" && e.name !== "open")
    .slice(-3)
    .map((e) => (e.name === "page" ? `page ${e.detail ?? ""}`.trim() : e.name))
    .join(" → ") || "open";

/** Where a visit came from: the referrer, or a utm_source / ref on the landing URL. */
const source = (v: VisitRow) => `${v.referrer ?? ""} ${v.landing ?? ""}`.toLowerCase();
const from = (re: RegExp) => (v: VisitRow, mine: boolean) => !mine && re.test(source(v));
/** The owner panel's visit filters; every one but "all" leaves out your own visits (and bots, see visitAnalytics). */
export const SEGMENTS = {
  external: (_v: VisitRow, mine: boolean) => !mine,
  tiktok: from(/tiktok/),
  instagram: from(/instagram/),
  youtube: from(/youtube|youtu\.be/),
  google: from(/google\./),
  /**
   * The tracker keeps only utm_source, lowercased with anything but a-z, 0-9, _ and - taken out (track.ts), so a tag
   * of "chatgpt.com" is stored as "chatgptcom": these match the name, never a dotted domain alone. "fb" counts only in
   * the tag (utm_source=fb, fb_ads) or as the referrer's site (fb.me, fb.com), never inside an id in the landing path.
   */
  chatgpt: from(/chatgpt|chat\.?openai\.?com/),
  facebook: from(/facebook|utm_source=fb|\/\/([a-z0-9-]+\.)?fb\.(com|me)\b/),
  /** Landed on /go, the TikTok and ads landing page. */
  adpage: (v: VisitRow, mine: boolean) => !mine && /^(https?:\/\/[^/]+)?\/go(\b|\/|\?|$)/.test(v.landing ?? ""),
  all: () => true,
} satisfies Record<string, (v: VisitRow, mine: boolean) => boolean>;
export type Segment = keyof typeof SEGMENTS;

/**
 * Where the owner panel's paywall count starts: this build of the site (next.config.ts sets UNSPOOL_BUILT_AT), so it
 * starts again from 0 with every update (owner's call, Dec 9 2026).
 */
const COUNT_FROM = process.env.UNSPOOL_BUILT_AT || "2026-12-09T15:00:00Z";
const PAYWALL_WHY: Record<string, string> = {
  wait: "Waiting on the free-reel timer",
  cap: "Out of free reels for today",
  signin: "Signed out",
  upgrade: "On a paid plan, out of credits",
  replay: "Tried to watch a free reel again",
};
export type PaywallHit = { visitId: string; at: string; why: string; reel: number | null; country: string | null; device: string | null; then: string };

/**
 * The owner panel's "Paywall hits": each person asked to pay (paywall_shown), once per day, newest first, with what they
 * did next in the same visit. "free:N" is left out: that is a free reel that was ready, not an ask.
 */
function paywallHits(visits: VisitRow[]) {
  const raw: (PaywallHit & { person: string })[] = [];
  for (const v of visits) {
    const device = v.user_agent ? parseDevice(v.user_agent) : null;
    if (device?.kind === "Bot") continue;
    v.events.forEach((e, i) => {
      if (e.name !== "paywall_shown") return;
      const [why, n] = (e.detail ?? "").split(":");
      if (why === "free") return;
      const after = v.events.slice(i + 1).filter((x) => x.t - e.t < 30 * 60_000);
      const did = (name: string) => after.find((x) => x.name === name);
      const tapped = did("checkout_clicked");
      const then = tapped
        ? did("checkout_cancelled") || did("checkout_reason")
          ? "Tapped the trial, came back from Stripe"
          : "Tapped the trial"
        : did("paywall_closed")
          ? "Closed it"
          : "Left with it open";
      raw.push({ person: v.visitor_id, visitId: v.id, at: new Date(Date.parse(v.started_at) + e.t).toISOString(), why: PAYWALL_WHY[why] ?? why ?? "?", reel: Number(n) || null, country: v.country, device: device?.label ?? null, then });
    });
  }
  // One hit per person per day (owner's call, Dec 11): the paywall reopens on every locked reel, so one person
  // swiping logged 5 hits in a minute. Keep their first ask that day, with the furthest they got (tapped > closed > left).
  // The day is Eastern, when the free reels reset: a UTC date split one evening's swiping in two at 7 pm Eastern.
  const rank = (t: string) => (t.startsWith("Tapped the trial, came") ? 3 : t.startsWith("Tapped") ? 2 : t === "Closed it" ? 1 : 0);
  const byPerson = new Map<string, PaywallHit & { person: string }>();
  for (const h of raw.sort((a, b) => a.at.localeCompare(b.at))) {
    const key = `${h.person}|${easternDay(h.at)}`;
    const prev = byPerson.get(key);
    if (!prev) byPerson.set(key, h);
    else if (rank(h.then) > rank(prev.then)) prev.then = h.then;
  }
  const hits = [...byPerson.values()];
  hits.sort((a, b) => b.at.localeCompare(a.at));
  const day = new Date(Date.now() - 864e5).toISOString();
  // asks: one per person per day; people and tapped: each person (browser) once, however many days they were asked.
  const count = (since: string) => {
    const xs = hits.filter((h) => h.at >= since);
    return { asks: xs.length, people: new Set(xs.map((h) => h.person)).size, tapped: new Set(xs.filter((h) => h.then.startsWith("Tapped")).map((h) => h.person)).size };
  };
  // Nobody asked in 12 hours: shown in red, worth a look (traffic, or something stopping people before the paywall).
  const stale = !hits[0] || Date.now() - Date.parse(hits[0].at) > 12 * 3600_000;
  const recent: PaywallHit[] = hits.slice(0, 15).map(({ person: _p, ...hit }) => (void _p, hit));
  return { stale, last24h: count(day), sinceUpdate: { since: COUNT_FROM, ...count(COUNT_FROM) }, recent };
}

export type FunnelGroup = { people: number; tapped: number };
/**
 * Sign-up to paywall to "Unlock" funnel, per person (visitor cookie) since COUNT_FROM, plus the acceptance rate split by
 * how many reels a person watched before their first paywall: tells whether seeing more proof makes people pay.
 */
function paywallFunnel(visits: VisitRow[]) {
  const people = new Map<string, VisitRow[]>();
  for (const v of visits) {
    if (v.started_at < COUNT_FROM) continue;
    if (v.user_agent && parseDevice(v.user_agent).kind === "Bot") continue;
    const list = people.get(v.visitor_id) ?? [];
    list.push(v);
    people.set(v.visitor_id, list);
  }
  let signups = 0, signupsPaywall = 0, signupsTapped = 0, sawPaywall = 0, tapped = 0;
  // Checkouts that completed (from Stripe's webhook, see creditVisits): a free trial started, or money taken.
  let trials = 0, paid = 0, signupsTrials = 0, signupsPaid = 0;
  const byProof: Record<"one" | "two" | "three", FunnelGroup> = { one: { people: 0, tapped: 0 }, two: { people: 0, tapped: 0 }, three: { people: 0, tapped: 0 } };
  for (const vs of people.values()) {
    const evs = vs
      .sort((a, b) => a.started_at.localeCompare(b.started_at))
      .flatMap((v) => v.events.map((e) => ({ ...e, at: Date.parse(v.started_at) + e.t })));
    const firstWall = evs.find((e) => e.name === "paywall_shown" && !(e.detail ?? "").startsWith("free"));
    const didTap = evs.some((e) => e.name === "checkout_clicked");
    const signed = vs.some((v) => v.signed_up);
    const trial = vs.some((v) => v.paid === "trial");
    const paying = vs.some((v) => v.paid && v.paid !== "trial");
    if (trial) trials++;
    if (paying) paid++;
    if (signed) {
      signups++;
      if (firstWall) signupsPaywall++;
      if (firstWall && didTap) signupsTapped++;
      if (trial) signupsTrials++;
      if (paying) signupsPaid++;
    }
    if (!firstWall) continue;
    sawPaywall++;
    if (didTap) tapped++;
    const watched = new Set(evs.filter((e) => e.name === "reel_viewed" && e.at <= firstWall.at).map((e) => `${e.detail}`)).size;
    const g = byProof[watched >= 3 ? "three" : watched === 2 ? "two" : "one"];
    g.people++;
    if (didTap) g.tapped++;
  }
  return { since: COUNT_FROM, signups, signupsPaywall, signupsTapped, sawPaywall, tapped, trials, paid, signupsTrials, signupsPaid, byProof };
}

/**
 * Marks on the rows themselves the visit each account was made in (Google and Apple sign-ups never send "signup_done",
 * so the stored flag missed them) and the visits whose checkouts completed (`paid`, the checkout's kind), from when each
 * account was made (profiles.created_at, written as the account is) and when each checkout completed
 * (public.checkout_events, from Stripe's webhook). See components/analytics/visit-credit.ts for the rules. If either
 * read fails the rows keep what was stored: the panel never fails over it.
 */
async function creditVisits(rows: (CreditVisit & { paid?: string | null; events?: VisitEvent[] })[]) {
  const users = [...new Set(rows.map((v) => v.user_id).filter((x): x is string => Boolean(x)))];
  if (!users.length) return;
  try {
    const db = adminClient();
    const createdAt = new Map<string, string>();
    const checkouts: CompletedCheckout[] = [];
    for (let i = 0; i < users.length; i += 150) {
      const ids = users.slice(i, i + 150);
      const [p, c] = await Promise.all([
        db.from("profiles").select("id,created_at").in("id", ids),
        db.from("checkout_events").select("user_id,at,kind").eq("event", "completed").in("user_id", ids),
      ]);
      if (p.error || c.error) console.error("[visits] crediting sign-ups and checkouts", p.error ?? c.error);
      for (const r of (p.data ?? []) as { id: string; created_at: string }[]) createdAt.set(r.id, r.created_at);
      checkouts.push(...((c.data ?? []) as CompletedCheckout[]));
    }
    const signups = signupVisitIds(rows, createdAt);
    const paid = paidVisitKinds(rows, checkouts);
    for (const v of rows) {
      if (signups.has(v.id)) {
        v.signed_up = true;
        // The trail shows "Account created" where it happened, as it does for email sign-ups.
        const made = v.user_id ? createdAt.get(v.user_id) : undefined;
        if (v.events && made) v.events = withSignupStep(v.events, v.started_at, made);
      }
      v.paid = paid.get(v.id) ?? null;
    }
  } catch (err) {
    console.error("[visits] crediting sign-ups and checkouts failed", err);
  }
}

/**
 * Every visit that started in [since, until], newest first (ties broken by id, so pages never overlap), PAGE rows a
 * request and PARALLEL requests at a time, up to `max` rows: past it the oldest are the ones left out (`capped`).
 * The cards used to read only the newest 2,000 rows (fewer under a 1,000 max-rows server cap) while saying "90 days",
 * and the chart read oldest first up to 50,000, so past that it dropped the newest days.
 */
async function visitWindow<T extends { id: string; started_at: string }>(cols: string, since: string, until: string, max: number): Promise<{ rows: T[]; capped: boolean }> {
  const db = adminClient();
  const page = async (from: number) => {
    const { data, error } = await db
      .from("visits")
      .select(cols)
      .gte("started_at", since)
      .lte("started_at", until)
      .order("started_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) console.error("[visits] reading the visit log", error);
    return (data ?? []) as unknown as T[];
  };
  const { count, error } = await db.from("visits").select("id", { count: "exact", head: true }).gte("started_at", since).lte("started_at", until);
  const pages: T[][] = [];
  let capped = false;
  if (!error && typeof count === "number") {
    // The size is known: read the pages a few at a time.
    const starts = Array.from({ length: Math.ceil(Math.min(count, max) / PAGE) }, (_, i) => i * PAGE);
    for (let i = 0; i < starts.length; i += PARALLEL) pages.push(...(await Promise.all(starts.slice(i, i + PARALLEL).map(page))));
    capped = count > max;
  } else {
    // It isn't: one page after another until a short one.
    for (let from = 0; from < max; from += PAGE) {
      const rows = await page(from);
      pages.push(rows);
      capped = rows.length === PAGE;
      if (!capped) break;
    }
  }
  // A visit logged while the pages were read can shift one onto the next: each row once.
  const byId = new Map<string, T>();
  for (const r of pages.flat()) byId.set(r.id, r);
  const rows = [...byId.values()].sort((a, b) => b.started_at.localeCompare(a.started_at) || b.id.localeCompare(a.id)).slice(0, max);
  return { rows, capped };
}

export async function visitAnalytics() {
  const now = Date.now();
  const since = new Date(now - 90 * 864e5).toISOString();
  const until = new Date(now).toISOString();
  const { rows: data, capped } = await visitWindow<VisitRow>(COLS, since, until, MAX_VISITS);
  // From when the cards count: the whole 90 days, or (past MAX_VISITS) from the oldest visit read.
  const coveredFrom = capped && data.length ? data[data.length - 1].started_at : since;
  const visits = (data ?? []) as VisitRow[];
  await creditVisits(visits);

  // Returning: this visitor cookie had an earlier visit.
  const first = new Map<string, string>();
  for (const v of visits) {
    const f = first.get(v.visitor_id);
    if (!f || v.started_at < f) first.set(v.visitor_id, v.started_at);
  }

  // Your own visits: signed in as you or as one of your test accounts (owner-test-...@unspool.cc, made by "1a"), or the
  // same browser / network as a visit that was.
  const ownerVisitors = new Set(visits.filter((v) => excludedFromResults(v.email)).map((v) => v.visitor_id));
  const ownerIps = new Set(visits.filter((v) => excludedFromResults(v.email) && v.ip).map((v) => v.ip as string));
  const isMine = (v: Pick<VisitRow, "email" | "visitor_id" | "ip">) => excludedFromResults(v.email) || ownerVisitors.has(v.visitor_id) || (!!v.ip && ownerIps.has(v.ip));

  // IP ↔ account, from signed-in visits.
  const byIp = new Map<string, { ip: string; country: string | null; emails: Set<string>; lastSeen: string; visits: number }>();
  const ipsByUser = new Map<string, Map<string, string | null>>();
  for (const v of visits) {
    if (!v.ip) continue;
    const row = byIp.get(v.ip) ?? { ip: v.ip, country: v.country, emails: new Set<string>(), lastSeen: v.last_seen_at, visits: 0 };
    row.visits += 1;
    if (v.email) row.emails.add(v.email);
    if (v.last_seen_at > row.lastSeen) row.lastSeen = v.last_seen_at;
    row.country ??= v.country;
    byIp.set(v.ip, row);
    if (v.user_id) {
      const ips = ipsByUser.get(v.user_id) ?? new Map<string, string | null>();
      ips.set(v.ip, v.country);
      ipsByUser.set(v.user_id, ips);
    }
  }
  // Every address, including ones that never signed in ("No account"). Shared (possible free-plan farming): two or more
  // accounts on it, yours and your test accounts not counted.
  const addresses = [...byIp.values()]
    .map((r) => ({ ip: r.ip, country: r.country, emails: [...r.emails], lastSeen: r.lastSeen, visits: r.visits, shared: [...r.emails].filter((e) => !excludedFromResults(e)).length > 1 }))
    .sort((a, b) => Number(b.shared) - Number(a.shared) || b.emails.length - a.emails.length || b.lastSeen.localeCompare(a.lastSeen))
    .slice(0, 300);

  // Before they signed up: visits that ended with nobody signed in (yours and bots left out, as on every other card).
  const anon = visits.filter((v) => !v.user_id && !v.signed_up && !isMine(v) && !isBot(v));
  const bounced = new Set(anon.filter((v) => v.duration_ms < BOUNCE_MS && v.events.every((e) => PASSIVE.has(e.name))));
  const stayed = anon.filter((v) => !bounced.has(v)).map((v) => v.duration_ms);
  const stops = new Map<Stop, { count: number; leads: Map<string, number> }>();
  for (const v of anon) {
    if (bounced.has(v)) continue;
    const s = stopOf(v);
    const b = stops.get(s) ?? { count: 0, leads: new Map<string, number>() };
    b.count += 1;
    const l = leadIn(v);
    b.leads.set(l, (b.leads.get(l) ?? 0) + 1);
    stops.set(s, b);
  }

  return {
    ipsByUser: Object.fromEntries([...ipsByUser].map(([id, ips]) => [id, [...ips].map(([ip, country]) => ({ ip, country }))])),
    visits: Object.fromEntries(
      (Object.keys(SEGMENTS) as Segment[]).map((key) => {
        const vs = visits.filter((v) => SEGMENTS[key](v, isMine(v)) && (key === "all" || !isBot(v)));
        const saw = vs.filter(sawPricing).length;
        const pressed = vs.filter((v) => v.checkout).length;
        return [key, {
      stats: { visits: vs.length, sawPricing: saw, pressedCheckout: pressed, pressedPct: saw ? Math.round((pressed / saw) * 100) : 0, signedUp: vs.filter((v) => v.signed_up).length, completedCheckout: vs.filter((v) => v.paid).length },
      recent: vs.slice(0, RECENT).map((v) => ({
        id: v.id,
        email: v.email,
        owner: isMine(v),
        ip: v.ip,
        country: v.country,
        returning: (first.get(v.visitor_id) ?? v.started_at) < v.started_at,
        checkout: v.checkout,
        signedUp: v.signed_up,
        paid: v.paid ?? null,
        duration: v.duration_ms,
        at: v.started_at,
        referrer: v.referrer,
        device: v.user_agent ? parseDevice(v.user_agent).label : null,
        ua: v.user_agent,
        events: v.events,
      })),
        }];
      }),
    ) as Record<Segment, { stats: { visits: number; sawPricing: number; pressedCheckout: number; pressedPct: number; signedUp: number; completedCheckout: number }; recent: unknown[] }>,
    addresses,
    coverage: { since, from: coveredFrom, visits: visits.length, capped },
    starts: startSplit(visits.filter((v) => !isMine(v))),
    devices: deviceSplit(visits.filter((v) => !isMine(v))),
    social: await socialAttribution(visits.filter((v) => !isMine(v)), { from: Date.parse(coveredFrom) }),
    arrivals: arrivalsOf(visits.filter((v) => !isMine(v))),
    paywall: paywallHits(visits.filter((v) => !isMine(v))),
    funnel: paywallFunnel(visits.filter((v) => !isMine(v))),
    // The chart counts every visit of the 90 days: from the rows above, or (past MAX_VISITS) from light rows of its own.
    ...dailyVisitors(capped ? (await visitWindow<ChartRow>(CHART_COLS, since, until, MAX_CHART_ROWS)).rows : visits, isMine, now),
    beforeSignup: {
      visits: anon.length,
      medianStay: median(stayed),
      leftAtOnce: bounced.size,
      list: anon.slice(0, 200).map((v) => ({ id: v.id, ip: v.ip, country: v.country, at: v.started_at, duration: v.duration_ms, events: v.events })),
      longest: Math.max(0, ...anon.map((v) => v.duration_ms)),
      stops: (Object.keys(STOP_LABELS) as Stop[]).map((s) => ({
        key: s,
        label: STOP_LABELS[s],
        count: stops.get(s)?.count ?? 0,
        leads: [...(stops.get(s)?.leads ?? new Map<string, number>())]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([trail, n]) => ({ trail, n })),
      })),
    },
  };
}

/** Escape LIKE wildcards so the search is a plain substring match. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * IP ↔ email lookup over the visit log: the emails seen on every IP matching `q`, the IPs seen for every
 * email matching `q`, and the matching visits themselves.
 */
export async function lookupVisits(raw: string) {
  const q = raw.trim().slice(0, 120);
  const db = adminClient();
  const since = new Date(Date.now() - 90 * 864e5).toISOString();
  const [{ data: byIpHit }, { data: byEmailHit }] = await Promise.all([
    db.from("visits").select("ip").gte("started_at", since).ilike("ip", like(q)).limit(500),
    db.from("visits").select("email").gte("started_at", since).ilike("email", like(q)).limit(500),
  ]);
  const ips = [...new Set((byIpHit ?? []).map((r) => r.ip as string))].slice(0, 50);
  const emails = [...new Set((byEmailHit ?? []).map((r) => r.email as string))].slice(0, 50);
  const [{ data: onIps }, { data: ofEmails }] = await Promise.all([
    ips.length ? db.from("visits").select(COLS).in("ip", ips).order("started_at", { ascending: false }).limit(500) : { data: [] },
    emails.length ? db.from("visits").select(COLS).in("email", emails).order("started_at", { ascending: false }).limit(500) : { data: [] },
  ]);
  const a = (onIps ?? []) as VisitRow[];
  const b = (ofEmails ?? []) as VisitRow[];

  const ipToEmails = ips.map((ip) => {
    const vs = a.filter((v) => v.ip === ip);
    return { ip, country: vs.find((v) => v.country)?.country ?? null, emails: [...new Set(vs.flatMap((v) => (v.email ? [v.email] : [])))] };
  });
  const emailToIps = emails.map((email) => {
    const seen = new Map<string, string | null>();
    for (const v of b) if (v.email === email && v.ip && !seen.has(v.ip)) seen.set(v.ip, v.country);
    return { email, ips: [...seen].map(([ip, country]) => ({ ip, country })) };
  });
  const all = new Map<string, VisitRow>();
  for (const v of [...a, ...b]) all.set(v.id, v);
  const visits = [...all.values()]
    .sort((x, y) => y.started_at.localeCompare(x.started_at))
    .slice(0, 100)
    .map((v) => ({ id: v.id, email: v.email, owner: isOwnerEmail(v.email), ip: v.ip, country: v.country, at: v.started_at, duration: v.duration_ms, events: v.events }));
  return { q, ipToEmails, emailToIps, visits };
}

/** One visit by id, shaped like the owner panel's list rows (for its own page, /owner/visit/[id]). */
export async function visitById(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = adminClient();
  const { data: v } = await db.from("visits").select("id,visitor_id,user_id,email,ip,country,user_agent,referrer,started_at,last_seen_at,duration_ms,events,signed_up,checkout").eq("id", id).maybeSingle();
  if (!v) return null;
  const { data: earlier } = await db.from("visits").select("id").eq("visitor_id", v.visitor_id).lt("started_at", v.started_at).limit(1);
  // Whether this was the visit its account was made in, or a checkout completed in it: decided among the account's visits.
  const mine = { id: v.id as string, user_id: (v.user_id as string | null) ?? null, started_at: v.started_at as string, last_seen_at: v.last_seen_at as string, signed_up: Boolean(v.signed_up), paid: null as string | null, events: (v.events as VisitEvent[]) ?? [] };
  if (mine.user_id) {
    const { data: theirs } = await db.from("visits").select("id,user_id,started_at,last_seen_at,signed_up").eq("user_id", mine.user_id).neq("id", mine.id).order("started_at", { ascending: false }).limit(500);
    await creditVisits([mine, ...((theirs ?? []) as CreditVisit[])]);
  }
  return {
    id: v.id as string,
    email: (v.email as string | null) ?? null,
    owner: false,
    ip: (v.ip as string | null) ?? null,
    country: (v.country as string | null) ?? null,
    returning: Boolean(earlier?.length),
    checkout: Boolean(v.checkout),
    signedUp: mine.signed_up,
    paid: mine.paid,
    duration: Number(v.duration_ms) || 0,
    at: v.started_at as string,
    referrer: (v.referrer as string | null) ?? null,
    device: (v.user_agent as string | null) ?? null,
    events: mine.events,
  };
}

/**
 * How people start an unspool: a file, a photo (a snapped or picked image), a typed topic or pasted notes. Counted from
 * each "upload_started" (its detail is the file's extension; typed topics travel as .prompt, pasted notes as .paste).
 */
function startSplit(visits: VisitRow[]) {
  const counts = { file: 0, photo: 0, topic: 0, paste: 0 };
  const week = { file: 0, photo: 0, topic: 0, paste: 0 };
  const day = { file: 0, photo: 0, topic: 0, paste: 0 };
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const dayAgo = new Date(Date.now() - 864e5).toISOString();
  for (const v of visits) {
    for (const e of v.events) {
      if (e.name !== "upload_started") continue;
      const d = (e.detail ?? "").toLowerCase();
      const kind = d === "prompt" ? "topic" : d === "paste" ? "paste" : /^(jpe?g|png|webp|heic|gif)$/.test(d) ? "photo" : "file";
      counts[kind] += 1;
      if (v.started_at >= weekAgo) week[kind] += 1;
      if (v.started_at >= dayAgo) day[kind] += 1;
    }
  }
  return { last90: counts, last7: week, last1: day };
}

export type DeviceCounts = { people: number; kinds: [string, number][]; systems: [string, number][]; browsers: [string, number][] };

/**
 * What people use, counted once per visitor (browser cookie), not per visit: phone, tablet or computer, the system and
 * the browser (in-app browsers like TikTok's and Instagram's named as such). Bots and link previews are left out.
 */
function deviceSplit(visits: VisitRow[]) {
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const count = (vs: VisitRow[]): DeviceCounts => {
    const latest = new Map<string, VisitRow>();
    for (const v of vs) if (!latest.has(v.visitor_id)) latest.set(v.visitor_id, v);
    const kinds = new Map<string, number>();
    const systems = new Map<string, number>();
    const browsers = new Map<string, number>();
    let people = 0;
    for (const v of latest.values()) {
      const d = parseDevice(v.user_agent);
      if (d.kind === "Bot") continue;
      people += 1;
      kinds.set(d.kind, (kinds.get(d.kind) ?? 0) + 1);
      systems.set(d.os, (systems.get(d.os) ?? 0) + 1);
      browsers.set(d.browser, (browsers.get(d.browser) ?? 0) + 1);
    }
    const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 8);
    return { people, kinds: top(kinds), systems: top(systems), browsers: top(browsers) };
  };
  // Visits come newest first, so the first visit seen per visitor is their latest device.
  const dayAgo = new Date(Date.now() - 864e5).toISOString();
  return { last90: count(visits), last7: count(visits.filter((v) => v.started_at >= weekAgo)), last1: count(visits.filter((v) => v.started_at >= dayAgo)) };
}

/** "2026-12-06", the calendar day in Eastern time (when the free reels reset). One formatter: it runs for every row. */
const ET_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
const easternDay = (iso: string) => ET_DAY.format(new Date(iso));

type ChartRow = Pick<VisitRow, "id" | "visitor_id" | "email" | "ip" | "user_agent" | "started_at">;
const CHART_COLS = "id,visitor_id,email,ip,user_agent,started_at";

/**
 * Visitors per day (Eastern), for the owner panel's chart: each browser once a day, your own visits and bots left out;
 * and the last 24 hours by hour (each browser once an hour), for its "1 day" view.
 * `uniques`: different browsers over the windows the panel totals (the last 24 hourly bars, the last 7 / 30 / 90 Eastern
 * days), each counted once however many hours or days it came back. Summing the bars counted one person once per bar.
 */
function dailyVisitors(rows: ChartRow[], isMine: (v: ChartRow) => boolean, now: number) {
  const days = new Map<string, Set<string>>();
  const hours = new Map<string, Set<string>>();
  const dayAgo = now - 24 * 3600e3;
  // The chart's 24 hourly bars start at the top of the hour 23 hours ago.
  const firstHour = Math.floor((now - 23 * 3600e3) / 3600e3) * 3600e3;
  const lastDays = (n: number) => new Set(Array.from({ length: n }, (_, k) => easternDay(new Date(now - k * 864e5).toISOString())));
  const windows = { d7: lastDays(7), d30: lastDays(30), d90: lastDays(90) };
  const uniq = { h24: new Set<string>(), d7: new Set<string>(), d30: new Set<string>(), d90: new Set<string>() };
  for (const v of rows) {
    if (isMine(v) || isBot(v)) continue;
    const d = easternDay(v.started_at);
    const set = days.get(d) ?? new Set<string>();
    set.add(v.visitor_id);
    days.set(d, set);
    for (const k of ["d7", "d30", "d90"] as const) if (windows[k].has(d)) uniq[k].add(v.visitor_id);
    const t = Date.parse(v.started_at);
    if (t >= firstHour) uniq.h24.add(v.visitor_id);
    if (t >= dayAgo - 3600e3) {
      const h = new Date(Math.floor(t / 3600e3) * 3600e3).toISOString();
      const hs = hours.get(h) ?? new Set<string>();
      hs.add(v.visitor_id);
      hours.set(h, hs);
    }
  }
  return {
    daily: [...days].map(([day, set]) => ({ day, visitors: set.size })).sort((a, b) => a.day.localeCompare(b.day)),
    hourly: [...hours].map(([hour, set]) => ({ hour, visitors: set.size })).sort((a, b) => a.hour.localeCompare(b.hour)),
    uniques: { h24: uniq.h24.size, d7: uniq.d7.size, d30: uniq.d30.size, d90: uniq.d90.size },
  };
}

/** The in-app browser a user agent belongs to, as signup-source's app keys ("tiktok", "google_app"...). */
const APP_KEY: Record<string, string> = { "TikTok app": "tiktok", "Instagram app": "instagram", "Facebook app": "facebook", "Snapchat app": "snapchat", "Google app": "google_app" };

/** The newest visits (bots left out) with where each came from, worked out the same way as for sign-ups. */
function arrivalsOf(visits: VisitRow[]) {
  return visits
    .filter((v) => parseDevice(v.user_agent).kind !== "Bot")
    .slice(0, 40)
    .map((v) => {
      const d = parseDevice(v.user_agent);
      const c = cameFrom({ referrer: v.referrer, landing: v.landing, app: APP_KEY[d.browser] ?? null, firstSeen: null, sharedRef: null });
      return { at: v.started_at, channel: c.channel, detail: c.via.join(", ") || null, landing: c.landing, signedUp: v.signed_up, device: d.label };
    });
}
