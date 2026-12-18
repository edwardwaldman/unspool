import "server-only";
import { parseDevice } from "./device";
import { excludedFromResults, expired, type ExperimentRow } from "./experiments";
import { EXPERIMENT_INFO, EXPERIMENT_KIND, isExperimentKey, isVariant, MIN_EXPOSED_FOR, plusWeekCents, type ExperimentKey, type ExperimentKind, type Variant } from "./experiments-shared";
import { bonferroni, breakEven, daysUntil, detectableAbove, familywiseChance, forcedWindows, isoInDays, latestEta, paceDays, probTestBeats, probTestBeatsScaled, progressTo, realisticLift, sampleSizePerArm, type FunnelPerson, type FunnelSide, type Progress } from "./experiment-power";
import { adminClient } from "./supabase/admin";

// The owner panel's A/B results: for each test and arm, how far each exposed person got, from the visit log, the
// checkout log, the trial table, billing events (paid invoices, trials called off) and top-up purchases.
// A person is an account when we know one (the arm on the profile wins), else a browser (the visitor cookie).
// The owner and owner test accounts are always left out, as are bots.

export const MIN_EXPOSED = 100;
/** Paywall tests decided on trials per paywall visitor (not per exposed person). */
const PER_PAYWALL_SEEN = new Set<ExperimentKey>(["card_note", "paywall_headline", "paywall_terms"]);
export const MIN_TRIALS = 10;
/** The referrals test's deciding number. Control has no invite card, so its arm brings nobody by design. */
export const REFERRAL_METRIC = "brought a friend who signed up / exposed";

export type ArmStats = {
  variant: Variant;
  label: string;
  exposed: number;
  paywallSeen: number;
  tappedTrial: number;
  checkoutStarted: number;
  trialStarted: number;
  cardDeclined: number;
  trialCancelled: number;
  paid: number;
  revenueCents: number;
  revenuePerExposedCents: number;
  /** Loading funnel: saw a loading card, then watched a reel after it (loading_done or reel_viewed), or left with none. */
  loadingSeen: number;
  reelAfterLoading: number;
  leftNoReel: number;
  /** Referral funnel (the referrals test): made an account through this person's invite link, after exposure. */
  broughtFriend: number;
  /** Friends who made an account through their link (all of them, not people). */
  friendsSignedUp: number;
  /** People one of whose friends made a reel and was paid the reward. */
  friendRewarded: number;
};
/** One day (Eastern) for one arm: people first exposed that day, and how many of them reached the deciding step. */
export type Verdict = { tone: "winner" | "leading" | "even" | "early" | "paused"; label: string; reason: string };
export type DayPoint = { day: string; control: { exposed: number; converted: number }; test: { exposed: number; converted: number } };
export type ResultRange = "1d" | "7d" | "30d" | "start";
export const isResultRange = (v: unknown): v is ResultRange => v === "1d" || v === "7d" || v === "30d" || v === "start";
export type ExperimentResult = {
  key: ExperimentKey;
  name: string;
  enabled: boolean;
  forced: Variant | null;
  /** A forced arm (or the test) ends on its own at this moment. */
  forcedUntil: string | null;
  startedAt: string | null;
  decides: string;
  kind: ExperimentKind;
  arms: ArmStats[];
  daily: DayPoint[];
  /** "too early to call" until each arm has MIN_EXPOSED people and MIN_TRIALS trials. */
  call: { ready: boolean; note: string };
  /** The verdict in plain words, with the reason (what the owner reads first). */
  verdict: Verdict;
  /** Two-proportion z-tests, test vs control, each with the chance test beats control (Beta(1,1) prior; null until both arms have data). */
  significance: { metric: string; control: number; test: number; z: number | null; p: number | null; chance: number | null }[];
  /** paywall_terms only: the same arms read within each price_week arm (a 2x2), since the line shows the price. */
  byPrice?: PriceSplit;
  /** When it can be called: each arm's progress since the test started (whatever the range) and its 7-day pace. */
  pace: CallPace;
  /** Downstream numbers that shouldn't get worse while the deciding one moves; flagged at p < 0.05. */
  guardrails: Guardrail[];
  /** How many comparisons this card shows (significance + guardrails), and what that does to "p < 0.05". */
  comparisons: { count: number; familywise: number; bonferroni: number };
  /** A test forced to its test arm (nobody split): the forced stretch vs the same length of time before it. */
  forcedCompare: ForcedCompare | null;
};

/** One arm on its way to a call: a bar per threshold (people and trials, or loading screens), and when all are met. */
export type ArmPace = { variant: Variant; bars: (Progress & { what: string })[]; ready: { done: boolean; eta: string | null } };
export type CallPace = {
  /** Only a running split adds people; paused, forced and ended tests get no date. */
  state: "running" | "paused" | "forced" | "ended";
  /** Days the pace is measured over: the last 7, or since the start when sooner (at least 1). */
  days: number;
  arms: ArmPace[];
  /** Every arm past every threshold, at this pace. */
  callable: { done: boolean; eta: string | null };
  /**
   * How sure a call can be, on the deciding number: the base rate (both arms, since the start), a realistic lift from it
   * (for the price test: the drop to break-even), the people per arm that lift needs (80% power, p < 0.05) and when the
   * slower arm gets there; and the lowest rate the call threshold itself would catch.
   */
  power: { metric: string; base: number; target: number; needPerArm: number; eta: string | null; callN: number; detectableAtCall: number | null; breakEven: boolean } | null;
};
/** chance: that test is the better side (its rate lower, where lower is better); null until both arms have data. */
export type Guardrail = { metric: string; control: number; test: number; controlN: number; testN: number; p: number | null; chance: number | null; better: "higher" | "lower"; flag: "worse" | "better" | null };
export type ForcedRate = { metric: string; before: number; after: number; beforeN: number; afterN: number; p: number | null; chance: number | null };
export type ForcedCompare = {
  variant: Variant;
  label: string;
  /** Start of the forced stretch: the latest of the last split exposure, the last change to the row and the start (see forcedCompare). */
  since: string;
  until: string | null;
  ended: boolean;
  /** Length of each side, in days. */
  days: number;
  before: FunnelSide;
  after: FunnelSide;
  rates: ForcedRate[];
  /** price_week only: the break-even line on trials and on payments per paywall visitor. */
  price: {
    oldCents: number;
    newCents: number;
    share: number;
    trials: { line: number | null; kept: number | null; earnsMore: boolean | null; chance: number | null };
    paid: { line: number | null; kept: number | null; earnsMore: boolean | null; chance: number | null };
    /** Paywall visitors per side a randomized split would need to catch a drop to break-even in trials. */
    splitNeeds: number | null;
  } | null;
};
/** One price_week arm's people in a paywall test's two arms (paywall_terms). */
export type PriceCell = { price: Variant; priceLabel: string; arms: ArmStats[]; significance: { metric: string; control: number; test: number; p: number | null }; ready: boolean; note: string };
export type PriceSplit = { cells: PriceCell[]; /** Exposed people with no price_week arm on record (left out of the 2x2). */ unknownPrice: number; note: string };

type Assignment = { experiment: string; visitor_id: string; user_id: string | null; variant: string; assigned_at: string };
/** One person in a test: an account when we know one, else a browser. */
type Person = { variant: Variant; since: number; visitors: Set<string>; user: string | null; excluded: boolean };
type Visit = { visitor_id: string; user_id: string | null; email: string | null; user_agent: string | null; started_at: string; events: { t: number; name: string; detail?: string }[] };

const chunk = <T,>(xs: T[], n = 150) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/** Normal CDF (Abramowitz-Stegun), for the two-sided p-value. */
function phi(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
/** Two-proportion z-test: x1 of n1 vs x2 of n2. */
export function twoProportion(x1: number, n1: number, x2: number, n2: number): { z: number | null; p: number | null } {
  if (!n1 || !n2) return { z: null, p: null };
  const pool = (x1 + x2) / (n1 + n2);
  const se = Math.sqrt(pool * (1 - pool) * (1 / n1 + 1 / n2));
  if (!se) return { z: null, p: null };
  const z = (x2 / n2 - x1 / n1) / se;
  return { z, p: 2 * (1 - phi(Math.abs(z))) };
}

const DAY_MS = 864e5;
const easternDay = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));

/** opts.forcedCompare: false skips the forced test's before/after (its own read of the visit log), for callers that don't show it. */
export async function experimentResults(rows: ExperimentRow[], range: ResultRange = "start", opts: { forcedCompare?: boolean } = {}): Promise<ExperimentResult[]> {
  const fromMs = range === "1d" ? Date.now() - DAY_MS : range === "7d" ? Date.now() - 7 * DAY_MS : range === "30d" ? Date.now() - 30 * DAY_MS : 0;
  const db = adminClient();
  // price_week's assignments too: paywall_terms is read split by the price each person was shown.
  const keys = [...new Set<ExperimentKey>([...rows.map((r) => r.key).filter(isExperimentKey), "price_week"])];
  const { data: asg } = await db.from("experiment_assignments").select("experiment,visitor_id,user_id,variant,assigned_at").in("experiment", keys).limit(50_000);
  const assignments = (asg ?? []) as Assignment[];
  const visitorIds = [...new Set(assignments.map((a) => a.visitor_id))];
  const visits: Visit[] = [];
  for (const ids of chunk(visitorIds)) {
    const { data } = await db.from("visits").select("visitor_id,user_id,email,user_agent,started_at,events").in("visitor_id", ids).limit(20_000);
    visits.push(...((data ?? []) as Visit[]));
  }
  const visitsBy = new Map<string, Visit[]>();
  for (const v of visits) visitsBy.set(v.visitor_id, [...(visitsBy.get(v.visitor_id) ?? []), v]);

  // Accounts behind these visitors, with their stored arms and emails (for the owner/test exclusion).
  const userIds = [...new Set([...assignments.map((a) => a.user_id), ...visits.map((v) => v.user_id)].filter((x): x is string => Boolean(x)))];
  const profiles = new Map<string, { email: string | null; experiments: Record<string, unknown> | null }>();
  const trials = new Map<string, string[]>();
  const declines = new Map<string, string[]>();
  const billing = new Map<string, { event: string; amount: number; at: string }[]>();
  const invites = new Map<string, { at: string; status: string }[]>();
  const referralTest = keys.some((k) => EXPERIMENT_KIND[k] === "referral");
  const push = <T,>(m: Map<string, T[]>, k: string | null, v: T) => k && m.set(k, [...(m.get(k) ?? []), v]);
  for (const ids of chunk(userIds)) {
    const [p, t, c, b, pu] = await Promise.all([
      db.from("profiles").select("id,email,experiments").in("id", ids),
      db.from("trial_users").select("user_id,created_at").in("user_id", ids),
      db.from("checkout_events").select("user_id,at").eq("event", "declined").in("user_id", ids),
      db.from("billing_events").select("user_id,event,amount,at").in("user_id", ids),
      db.from("purchases").select("user_id,amount,created_at").gt("amount", 0).in("user_id", ids),
    ]);
    for (const r of (p.data ?? []) as { id: string; email: string | null; experiments: Record<string, unknown> | null }[]) profiles.set(r.id, r);
    for (const r of (t.data ?? []) as { user_id: string; created_at: string }[]) push(trials, r.user_id, r.created_at);
    for (const r of (c.data ?? []) as { user_id: string; at: string }[]) push(declines, r.user_id, r.at);
    for (const r of (b.data ?? []) as { user_id: string; event: string; amount: number; at: string }[]) push(billing, r.user_id, r);
    for (const r of (pu.data ?? []) as { user_id: string; amount: number; created_at: string }[]) push(billing, r.user_id, { event: "purchase", amount: r.amount, at: r.created_at });
    // The referrals test: friends who made an account through each person's invite link (none before its migration).
    if (referralTest) {
      const { data: rf } = await db.from("referrals").select("referrer_id,created_at,status").in("referrer_id", ids);
      for (const r of (rf ?? []) as { referrer_id: string; created_at: string; status: string }[]) push(invites, r.referrer_id, { at: r.created_at, status: r.status });
    }
  }

  // A test forced to its test arm splits nobody: its forced stretch vs the same length of time before it (not randomized).
  const forcedBy = new Map<string, ForcedCompare | null>();
  for (const row of rows) {
    // The forced before/after reads the paywall: it says nothing about the invite card.
    if (opts.forcedCompare === false || !isExperimentKey(row.key) || EXPERIMENT_KIND[row.key] === "referral" || row.forced_variant !== "test" || !row.enabled) continue;
    forcedBy.set(row.key, await forcedCompare(row, assignments).catch((err) => (console.error("[experiment-results] forced compare failed", err), null)));
  }

  // Each browser's price_week arm (the price its paywall showed), for the paywall_terms price split.
  const priceArmByVisitor = new Map<string, Variant>();
  for (const a of assignments) if (a.experiment === "price_week" && isVariant(a.variant)) priceArmByVisitor.set(a.visitor_id, a.variant);

  return rows.filter((r) => isExperimentKey(r.key)).map((row) => {
    const key = row.key as ExperimentKey;
    // One person per account (else per browser): their arm, when they were first exposed, and their browsers.
    const people = new Map<string, Person>();
    for (const a of assignments.filter((x) => x.experiment === key)) {
      const vs = visitsBy.get(a.visitor_id) ?? [];
      const user = a.user_id ?? vs.find((v) => v.user_id)?.user_id ?? null;
      const prof = user ? profiles.get(user) : undefined;
      const stored = prof?.experiments?.[key];
      const variant = isVariant(stored) ? stored : isVariant(a.variant) ? a.variant : null;
      if (!variant) continue;
      const bot = vs.length > 0 && vs.every((v) => v.user_agent && parseDevice(v.user_agent).kind === "Bot");
      const excluded = bot || excludedFromResults(prof?.email) || vs.some((v) => excludedFromResults(v.email));
      const id = user ? `u:${user}` : `v:${a.visitor_id}`;
      const cur = people.get(id);
      const since = Date.parse(a.assigned_at);
      if (cur) {
        cur.visitors.add(a.visitor_id);
        cur.since = Math.min(cur.since, since);
        cur.excluded ||= excluded;
      } else people.set(id, { variant, since, visitors: new Set([a.visitor_id]), user, excluded });
    }

    const kind = EXPERIMENT_KIND[key];
    // `only`: a subset of people (the paywall_terms price split).
    const armStats = (fromAt: number, days: Map<string, DayPoint>, only: (p: Person) => boolean = () => true): ArmStats[] => (["control", "test"] as Variant[]).map((variant) => {
      const s: ArmStats = { variant, label: EXPERIMENT_INFO[key][variant], exposed: 0, paywallSeen: 0, tappedTrial: 0, checkoutStarted: 0, trialStarted: 0, cardDeclined: 0, trialCancelled: 0, paid: 0, revenueCents: 0, revenuePerExposedCents: 0, loadingSeen: 0, reelAfterLoading: 0, leftNoReel: 0, broughtFriend: 0, friendsSignedUp: 0, friendRewarded: 0 };
      for (const p of people.values()) {
        if (p.excluded || p.variant !== variant || p.since < fromAt || !only(p)) continue;
        s.exposed++;
        const dayKey = easternDay(p.since);
        const day = days.get(dayKey) ?? { day: dayKey, control: { exposed: 0, converted: 0 }, test: { exposed: 0, converted: 0 } };
        days.set(dayKey, day);
        day[variant].exposed++;
        const before = { trial: s.trialStarted, reel: s.reelAfterLoading, friend: s.broughtFriend };
        const from = p.since - 60_000; // the exposure is logged as the screen opens, a moment before the paywall
        const evs = [...p.visitors].flatMap((vid) => (visitsBy.get(vid) ?? []).flatMap((v) => v.events.map((e) => ({ ...e, at: Date.parse(v.started_at) + (e.t || 0) }))));
        const after = evs.filter((e) => e.at >= from);
        if (after.some((e) => e.name === "paywall_shown" && !(e.detail ?? "").startsWith("free"))) s.paywallSeen++;
        if (after.some((e) => e.name === "checkout_clicked" && /trial/.test(e.detail ?? ""))) s.tappedTrial++;
        // Loading funnel: their first loading card after exposure, then a watched reel (or none) after it.
        const shown = after.filter((e) => e.name === "loading_shown").sort((a, b) => a.at - b.at)[0];
        if (shown) {
          s.loadingSeen++;
          if (after.some((e) => (e.name === "loading_done" || e.name === "reel_viewed") && e.at >= shown.at)) s.reelAfterLoading++;
          else s.leftNoReel++;
        }
        const converted = () => {
          if (kind === "loading" ? s.reelAfterLoading > before.reel : kind === "referral" ? s.broughtFriend > before.friend : s.trialStarted > before.trial) day[variant].converted++;
        };
        if (!p.user) {
          converted();
          continue;
        }
        const since = (iso: string) => Date.parse(iso) >= from;
        const bill = (billing.get(p.user) ?? []).filter((b) => since(b.at));
        if (bill.some((b) => b.event === "checkout_started")) s.checkoutStarted++;
        if ((trials.get(p.user) ?? []).some(since)) s.trialStarted++;
        if ((declines.get(p.user) ?? []).some(since)) s.cardDeclined++;
        if (bill.some((b) => b.event === "trial_cancelled")) s.trialCancelled++;
        if (bill.some((b) => b.event === "paid" && b.amount > 0)) s.paid++;
        s.revenueCents += bill.filter((b) => b.event === "paid" || b.event === "purchase").reduce((t, b) => t + (b.amount || 0), 0);
        const friends = (invites.get(p.user) ?? []).filter((r) => since(r.at));
        if (friends.length) s.broughtFriend++;
        s.friendsSignedUp += friends.length;
        if (friends.some((r) => r.status === "rewarded")) s.friendRewarded++;
        converted();
      }
      s.revenuePerExposedCents = s.exposed ? s.revenueCents / s.exposed : 0;
      return s;
    });
    const days = new Map<string, DayPoint>();
    const arms = armStats(fromMs, days);
    // The call is about the whole test: since it started, whatever range the table shows.
    const sinceStart = fromMs ? armStats(0, new Map()) : arms;

    const [c, t] = arms;
    // Enough to call: the paywall tests need ~100 people and 10+ trials per arm; the loading test ~100 loading screens;
    // the referrals test 50 people per arm (the owner's rule for it: no trial count, it isn't decided on trials).
    const minExposed = MIN_EXPOSED_FOR[key];
    const ready = kind === "loading" ? arms.every((a) => a.loadingSeen >= minExposed) : kind === "referral" ? arms.every((a) => a.exposed >= minExposed) : arms.every((a) => a.exposed >= minExposed && a.trialStarted >= MIN_TRIALS);
    const sig = (metric: string, x: (a: ArmStats) => number, n: (a: ArmStats) => number) => {
      const r = twoProportion(x(c), n(c), x(t), n(t));
      return { metric, control: n(c) ? x(c) / n(c) : 0, test: n(t) ? x(t) / n(t) : 0, ...r, chance: n(c) && n(t) ? probTestBeats(x(c), n(c), x(t), n(t)) : null };
    };
    const significance =
      kind === "loading"
        ? [sig("watched a reel / loading screens", (a) => a.reelAfterLoading, (a) => a.loadingSeen), sig("trial started / exposed", (a) => a.trialStarted, (a) => a.exposed)]
        : kind === "referral"
          ? [sig(REFERRAL_METRIC, (a) => a.broughtFriend, (a) => a.exposed), sig("trial started / exposed", (a) => a.trialStarted, (a) => a.exposed), sig("paid / exposed", (a) => a.paid, (a) => a.exposed)]
          : [
            sig("trial started / exposed", (a) => a.trialStarted, (a) => a.exposed),
            sig("paid / exposed", (a) => a.paid, (a) => a.exposed),
            ...(PER_PAYWALL_SEEN.has(key) ? [sig("trial started / paywall seen", (a) => a.trialStarted, (a) => a.paywallSeen)] : []),
          ];
    const need = arms.map((a) => (kind === "loading" ? `${a.variant}: ${a.loadingSeen}/${minExposed} loading screens` : kind === "referral" ? `${a.variant}: ${a.exposed}/${minExposed} exposed` : `${a.variant}: ${a.exposed}/${minExposed} exposed, ${a.trialStarted}/${MIN_TRIALS} trials`)).join(" · ");
    let note = `Too early to call (${need}).`;
    if (ready) {
      const main = key === "price_week" ? null : significance[PER_PAYWALL_SEEN.has(key) ? 2 : 0];
      if (key === "price_week") {
        const lead = t.revenuePerExposedCents >= c.revenuePerExposedCents ? t : c;
        note = `Revenue per exposed visitor: control ${(c.revenuePerExposedCents / 100).toFixed(2)}, test ${(t.revenuePerExposedCents / 100).toFixed(2)} dollars. ${lead.variant} leads. Paid conversion p = ${significance[1].p?.toFixed(3) ?? "–"}.`;
      } else if (main) note = main.p !== null && main.p < 0.05 ? `${main.test > main.control ? "test" : "control"} wins on ${main.metric} (p = ${main.p.toFixed(3)}).` : `No clear difference yet on ${main.metric} (p = ${main.p?.toFixed(3) ?? "–"}).`;
    }
    const verdict = verdictFor(key, kind, row, arms, ready, significance);
    const pace = paceFor(key, kind, row, sinceStart, recentArrivals(people, visitsBy, trials));
    const guardrails = GUARDRAILS[key].map(([metric, x, n, better]) => {
      const r = twoProportion(x(c), n(c), x(t), n(t));
      const flag: Guardrail["flag"] = r.p !== null && r.p < 0.05 ? ((r.z ?? 0) > 0 === (better === "higher") ? "better" : "worse") : null;
      // Like p: no chance figure until both arms have data (one empty arm would be compared with the prior alone).
      const higher = n(c) && n(t) ? probTestBeats(x(c), n(c), x(t), n(t)) : null;
      const chance = higher === null ? null : better === "higher" ? higher : 1 - higher;
      return { metric, control: n(c) ? x(c) / n(c) : 0, test: n(t) ? x(t) / n(t) : 0, controlN: n(c), testN: n(t), p: r.p, chance, better, flag };
    });
    const count = significance.length + guardrails.length;
    // paywall_terms: the line shows the price, so the owner reads it within each price arm too ($3.99 / $5.99 x control / test).
    let byPrice: PriceSplit | undefined;
    if (key === "paywall_terms") {
      const priceOf = (p: Person): Variant | null => {
        const stored = p.user ? profiles.get(p.user)?.experiments?.price_week : undefined;
        if (isVariant(stored)) return stored;
        for (const vid of p.visitors) {
          const a = priceArmByVisitor.get(vid);
          if (a) return a;
        }
        return null;
      };
      const cells = (["control", "test"] as Variant[]).map((price): PriceCell => {
        const cellArms = armStats(fromMs, new Map(), (p) => priceOf(p) === price);
        const [cc, ct] = cellArms;
        const r = twoProportion(cc.trialStarted, cc.paywallSeen, ct.trialStarted, ct.paywallSeen);
        const significance = { metric: "trial started / paywall seen", control: cc.paywallSeen ? cc.trialStarted / cc.paywallSeen : 0, test: ct.paywallSeen ? ct.trialStarted / ct.paywallSeen : 0, p: r.p };
        const cellReady = cellArms.every((a) => a.exposed >= minExposed && a.trialStarted >= MIN_TRIALS);
        const need = cellArms.map((a) => `${a.variant} ${a.exposed}/${minExposed} people, ${a.trialStarted}/${MIN_TRIALS} trials`).join("; ");
        const note = !cellReady
          ? `Too small to read yet (${need}).`
          : significance.p !== null && significance.p < 0.05
            ? `${significance.test > significance.control ? "test" : "control"} wins at this price (p = ${significance.p.toFixed(3)}).`
            : `No clear difference at this price (p = ${significance.p?.toFixed(3) ?? "–"}).`;
        return { price, priceLabel: EXPERIMENT_INFO.price_week[price], arms: cellArms, significance, ready: cellReady, note };
      });
      const unknownPrice = [...people.values()].filter((p) => !p.excluded && p.since >= fromMs && priceOf(p) === null).length;
      const note = cells.every((c) => c.ready)
        ? "Each price cell has enough people to read on its own."
        : `The samples are too small to read by price yet: each of the 4 cells needs about ${minExposed} people and ${MIN_TRIALS} trials, about 4 times what the whole test needs. Until then, read the combined result above.`;
      byPrice = { cells, unknownPrice, note };
    }
    return {
      key,
      name: EXPERIMENT_INFO[key].name,
      enabled: row.enabled && !expired(row),
      forced: isVariant(row.forced_variant) && !expired(row) ? row.forced_variant : null,
      forcedUntil: row.forced_until,
      startedAt: row.started_at,
      decides: EXPERIMENT_INFO[key].decides,
      kind,
      arms,
      daily: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
      call: { ready, note },
      verdict,
      significance,
      pace,
      guardrails,
      comparisons: { count, familywise: familywiseChance(count), bonferroni: bonferroni(count) },
      forcedCompare: forcedBy.get(key) ?? null,
      ...(byPrice ? { byPrice } : {}),
    };
  });
}

// ---- When it can be called, and how sure (the maths is in lib/experiment-power.ts) ----

type Recent = Record<Variant, { exposed: number; trials: number; loading: number }>;
/**
 * Arrivals over the last 7 days, per arm: people first exposed, first trials after exposure and first loading screens
 * after exposure that happened in that time (each person counted once, as in ArmStats).
 */
function recentArrivals(people: Map<string, Person>, visitsBy: Map<string, Visit[]>, trials: Map<string, string[]>, now = Date.now()): Recent {
  const fromMs = now - 7 * DAY_MS;
  const out: Recent = { control: { exposed: 0, trials: 0, loading: 0 }, test: { exposed: 0, trials: 0, loading: 0 } };
  for (const p of people.values()) {
    if (p.excluded) continue;
    const r = out[p.variant];
    const from = p.since - 60_000;
    if (p.since >= fromMs) r.exposed++;
    const firstTrial = Math.min(...(p.user ? (trials.get(p.user) ?? []) : []).map((iso) => Date.parse(iso)).filter((at) => at >= from));
    if (Number.isFinite(firstTrial) && firstTrial >= fromMs) r.trials++;
    const loads = [...p.visitors].flatMap((vid) => (visitsBy.get(vid) ?? []).flatMap((v) => v.events.filter((e) => e.name === "loading_shown").map((e) => Date.parse(v.started_at) + (e.t || 0))));
    const firstLoad = Math.min(...loads.filter((at) => at >= from));
    if (Number.isFinite(firstLoad) && firstLoad >= fromMs) r.loading++;
  }
  return out;
}

/** The deciding number's counts (the verdict's main metric): what "how sure" is about. */
const DECIDING: Record<ExperimentKey, { metric: string; x: (a: ArmStats) => number; n: (a: ArmStats) => number; per: "person" | "paywall" | "loading" }> = {
  price_week: { metric: "paid / exposed", x: (a) => a.paid, n: (a) => a.exposed, per: "person" },
  card_note: { metric: "trial started / paywall seen", x: (a) => a.trialStarted, n: (a) => a.paywallSeen, per: "paywall" },
  paywall_once: { metric: "trial started / exposed", x: (a) => a.trialStarted, n: (a) => a.exposed, per: "person" },
  loading_5s: { metric: "watched a reel / loading screens", x: (a) => a.reelAfterLoading, n: (a) => a.loadingSeen, per: "loading" },
  paywall_headline: { metric: "trial started / paywall seen", x: (a) => a.trialStarted, n: (a) => a.paywallSeen, per: "paywall" },
  referrals: { metric: REFERRAL_METRIC, x: (a) => a.broughtFriend, n: (a) => a.exposed, per: "person" },
  paywall_terms: { metric: "trial started / paywall seen", x: (a) => a.trialStarted, n: (a) => a.paywallSeen, per: "paywall" },
};

/** Each arm's bars toward the call thresholds, its 7-day pace and the dates; then how many people a sure answer takes. */
function paceFor(key: ExperimentKey, kind: ExperimentKind, row: ExperimentRow, arms: ArmStats[], recent: Recent, now = Date.now()): CallPace {
  // Off beats forced (experiments.ts shows a switched-off test's control to everyone, forced or not).
  const state: CallPace["state"] = expired(row, now) ? "ended" : !row.enabled ? "paused" : isVariant(row.forced_variant) ? "forced" : "running";
  const running = state === "running";
  const startMs = row.started_at ? Date.parse(row.started_at) : null;
  const days = paceDays(startMs, now);
  const bar = (what: string, have: number, need: number, arrived: number) => ({ what, ...progressTo(have, need, running ? arrived : 0, days, now) });
  const paces: ArmPace[] = arms.map((a) => {
    const r = recent[a.variant];
    const minExposed = MIN_EXPOSED_FOR[key];
    const bars =
      kind === "loading"
        ? [bar("loading screens", a.loadingSeen, minExposed, r.loading)]
        : kind === "referral"
          ? [bar("people", a.exposed, minExposed, r.exposed)]
          : [bar("people", a.exposed, minExposed, r.exposed), bar("trials", a.trialStarted, MIN_TRIALS, r.trials)];
    return { variant: a.variant, bars, ready: latestEta(bars) };
  });
  const callable = latestEta(paces.flatMap((p) => p.bars));

  // How sure: a realistic lift on the deciding number from both arms' rate so far, and the people per arm it needs.
  const d = DECIDING[key];
  const x = arms.reduce((t, a) => t + d.x(a), 0);
  const n = arms.reduce((t, a) => t + d.n(a), 0);
  const base = n ? x / n : 0;
  const priceTest = key === "price_week";
  const target = priceTest ? base * (plusWeekCents("control") / plusWeekCents("test")) : realisticLift(base);
  const needPerArm = target === null || !(base > 0 && base < 1) ? null : sampleSizePerArm(base, target);
  let power: CallPace["power"] = null;
  if (target !== null && needPerArm !== null) {
    // The denominator's pace per arm: loading screens, or people (scaled by the share who saw the paywall).
    const perDay = (a: ArmStats) => {
      const r = recent[a.variant];
      if (!running) return null;
      if (d.per === "loading") return r.loading ? r.loading / days : null;
      const share = d.per === "person" ? 1 : a.exposed ? d.n(a) / a.exposed : 0;
      return r.exposed && share ? (r.exposed / days) * share : null;
    };
    const waits = arms.map((a) => daysUntil(needPerArm - d.n(a), perDay(a)));
    const eta = waits.every((w) => w !== null) ? isoInDays(now, Math.max(...(waits as number[]))) : null;
    power = { metric: d.metric, base, target, needPerArm, eta, callN: MIN_EXPOSED_FOR[key], detectableAtCall: priceTest ? null : detectableAbove(base, MIN_EXPOSED_FOR[key]), breakEven: priceTest };
  }
  return { state, days, arms: paces, callable, power };
}

/** Downstream numbers that shouldn't get worse while the deciding one moves, and which way is better for each. */
const GUARDRAILS: Record<ExperimentKey, [string, (a: ArmStats) => number, (a: ArmStats) => number, "higher" | "lower"][]> = {
  price_week: [
    ["tapped trial / paywall seen", (a) => a.tappedTrial, (a) => a.paywallSeen, "higher"],
    ["trial cancelled / trial started", (a) => a.trialCancelled, (a) => a.trialStarted, "lower"],
  ],
  card_note: [
    ["tapped trial / paywall seen", (a) => a.tappedTrial, (a) => a.paywallSeen, "higher"],
    ["trial cancelled / trial started", (a) => a.trialCancelled, (a) => a.trialStarted, "lower"],
  ],
  paywall_once: [
    ["tapped trial / exposed", (a) => a.tappedTrial, (a) => a.exposed, "higher"],
    ["trial cancelled / trial started", (a) => a.trialCancelled, (a) => a.trialStarted, "lower"],
  ],
  loading_5s: [
    ["paywall seen / exposed", (a) => a.paywallSeen, (a) => a.exposed, "higher"],
    ["tapped trial / exposed", (a) => a.tappedTrial, (a) => a.exposed, "higher"],
  ],
  paywall_headline: [
    ["tapped trial / paywall seen", (a) => a.tappedTrial, (a) => a.paywallSeen, "higher"],
    ["trial cancelled / trial started", (a) => a.trialCancelled, (a) => a.trialStarted, "lower"],
  ],
  // Free reels for both sides could stand in for a trial or a payment: those mustn't fall.
  referrals: [
    ["trial started / exposed", (a) => a.trialStarted, (a) => a.exposed, "higher"],
    ["paid / exposed", (a) => a.paid, (a) => a.exposed, "higher"],
  ],  // Clearer terms could start more trials that then cancel: cancellations mustn't rise.
  paywall_terms: [
    ["tapped trial / paywall seen", (a) => a.tappedTrial, (a) => a.paywallSeen, "higher"],
    ["trial cancelled / trial started", (a) => a.trialCancelled, (a) => a.trialStarted, "lower"],
  ],
};

/** Each side of a forced test's before/after is at most this long. */
const FORCED_MAX_DAYS = 14;
const firstUser = (vs: Visit[]) => vs.find((v) => v.user_id)?.user_id ?? null;
/**
 * The paywall that offers the trial and Plus at its price: the free-reel gate a signed-in free account gets
 * (paywall_shown "cap:N" or "wait:N", components/reel/drip-gate.tsx). The before/after counts only these: the signed-out
 * sheet ("signin") is a sign-up form with no price, and its traffic moves with every sign-up change; "upgrade" goes to
 * accounts that already pay; "free" is a ready free reel. A split's arms share that mix, a before/after doesn't.
 */
const OFFER_WALL = /^(cap|wait)(:|$)/;

/**
 * A test forced to its test arm splits nobody (experiments.ts logs no exposure while forced), so the only comparison is
 * in time: the forced stretch against the same length of time just before it, on everyone shown the free-reel paywall
 * (OFFER_WALL). Not randomized: the days, the traffic and the fixes shipped in between all differ.
 * No column records when the force began, so it starts at the latest of the last split exposure (the log stops when
 * forcing starts), the last change to the row (the owner's switch writes updated_at) and the start: the latest one of
 * them is the safest. The "before" side leaves out anyone who had been in the split's test arm (they saw the same thing).
 */
async function forcedCompare(row: ExperimentRow, assignments: Assignment[], now = Date.now()): Promise<ForcedCompare | null> {
  // Switched off, a forced arm shows nobody anything (experiments.ts), and updated_at would mark the switch-off instead.
  if (!isExperimentKey(row.key) || row.forced_variant !== "test" || !row.enabled) return null;
  const key = row.key;
  const mine = assignments.filter((a) => a.experiment === key);
  const marks = [...mine.map((a) => Date.parse(a.assigned_at)), Date.parse(row.updated_at), row.started_at ? Date.parse(row.started_at) : NaN].filter(Number.isFinite);
  if (!marks.length) return null;
  const sinceMs = Math.min(Math.max(...marks), now);
  const untilMs = row.forced_until ? Date.parse(row.forced_until) : null;
  const endMs = Math.max(sinceMs, Math.min(now, untilMs ?? now));
  const span = Math.min(endMs - sinceMs, FORCED_MAX_DAYS * DAY_MS);
  const w = { beforeStart: sinceMs - span, since: sinceMs, end: sinceMs + span };
  // "Before" leaves out people who saw the paywall in the span before it, as "after" does (forcedWindows): read that too.
  const lookback = w.beforeStart - span;

  // Every visit that could hold a step in either window or the lookback (a visit can run for hours, so a day early).
  const db = adminClient();
  const visits: Visit[] = [];
  for (let page = 0; page < 20; page++) {
    const { data, error } = await db
      .from("visits")
      .select("visitor_id,user_id,email,user_agent,started_at,events")
      .gte("started_at", new Date(lookback - DAY_MS).toISOString())
      .lt("started_at", new Date(w.end).toISOString())
      .order("started_at")
      .range(page * 1000, page * 1000 + 999);
    if (error) throw error;
    visits.push(...((data ?? []) as Visit[]));
    if (!data || data.length < 1000) break;
  }
  const byVisitor = new Map<string, Visit[]>();
  for (const v of visits) byVisitor.set(v.visitor_id, [...(byVisitor.get(v.visitor_id) ?? []), v]);
  const userIds = [...new Set(visits.map((v) => v.user_id).filter((x): x is string => Boolean(x)))];
  const profiles = new Map<string, { email: string | null; experiments: Record<string, unknown> | null }>();
  const trials = new Map<string, number[]>();
  const paid = new Map<string, { at: number; cents: number }[]>();
  for (const ids of chunk(userIds)) {
    const [p, t, b] = await Promise.all([
      db.from("profiles").select("id,email,experiments").in("id", ids),
      db.from("trial_users").select("user_id,created_at").in("user_id", ids),
      db.from("billing_events").select("user_id,amount,at").eq("event", "paid").in("user_id", ids),
    ]);
    for (const r of (p.data ?? []) as { id: string; email: string | null; experiments: Record<string, unknown> | null }[]) profiles.set(r.id, r);
    for (const r of (t.data ?? []) as { user_id: string; created_at: string }[]) trials.set(r.user_id, [...(trials.get(r.user_id) ?? []), Date.parse(r.created_at)]);
    for (const r of (b.data ?? []) as { user_id: string; amount: number; at: string }[]) paid.set(r.user_id, [...(paid.get(r.user_id) ?? []), { at: Date.parse(r.at), cents: r.amount || 0 }]);
  }
  const armOf = new Map(mine.map((a) => [a.visitor_id, a.variant]));

  // One person per account (else per browser), as everywhere on this page; you, owner test accounts and bots left out.
  const people = new Map<string, { visits: Visit[]; user: string | null; arm: boolean }>();
  for (const [vid, vs] of byVisitor) {
    const user = firstUser(vs);
    const id = user ? `u:${user}` : `v:${vid}`;
    const cur = people.get(id) ?? { visits: [], user, arm: false };
    cur.visits.push(...vs);
    cur.arm ||= armOf.get(vid) === "test";
    people.set(id, cur);
  }
  const funnel: FunnelPerson[] = [];
  for (const p of people.values()) {
    const prof = p.user ? profiles.get(p.user) : undefined;
    if (excludedFromResults(prof?.email) || p.visits.some((v) => excludedFromResults(v.email))) continue;
    if (p.visits.every((v) => v.user_agent && parseDevice(v.user_agent).kind === "Bot")) continue;
    const evs = p.visits.flatMap((v) => v.events.map((e) => ({ ...e, at: Date.parse(v.started_at) + (e.t || 0) })));
    funnel.push({
      paywall: evs.filter((e) => e.name === "paywall_shown" && OFFER_WALL.test(e.detail ?? "")).map((e) => e.at),
      taps: evs.filter((e) => e.name === "checkout_clicked" && /trial/.test(e.detail ?? "")).map((e) => e.at),
      trials: p.user ? (trials.get(p.user) ?? []) : [],
      payments: p.user ? (paid.get(p.user) ?? []) : [],
      sawForcedArm: p.arm || prof?.experiments?.[key] === "test",
    });
  }
  const { before, after } = forcedWindows(funnel, w);
  const rate = (metric: string, x: (s: FunnelSide) => number) => {
    const r = twoProportion(x(before), before.paywall, x(after), after.paywall);
    return { metric, before: before.paywall ? x(before) / before.paywall : 0, after: after.paywall ? x(after) / after.paywall : 0, beforeN: before.paywall, afterN: after.paywall, p: r.p, chance: before.paywall && after.paywall ? probTestBeats(x(before), before.paywall, x(after), after.paywall) : null };
  };
  const rates = [rate("tapped trial / paywall seen", (s) => s.tapped), rate("trial started / paywall seen", (s) => s.trials), rate("paid / paywall seen", (s) => s.paid)];
  let price: ForcedCompare["price"] = null;
  if (key === "price_week") {
    const oldCents = plusWeekCents("control");
    const newCents = plusWeekCents("test");
    const k = oldCents / newCents;
    const line = (i: number, x: (s: FunnelSide) => number) => {
      const r = rates[i];
      const b = breakEven(oldCents, newCents, before.paywall ? r.before : null, after.paywall ? r.after : null);
      return { line: b.line, kept: b.kept, earnsMore: b.earnsMore, chance: before.paywall && after.paywall ? probTestBeatsScaled(x(before), before.paywall, x(after), after.paywall, k) : null };
    };
    const t0 = rates[1].before;
    price = { oldCents, newCents, share: k, trials: line(1, (s) => s.trials), paid: line(2, (s) => s.paid), splitNeeds: t0 > 0 && t0 < 1 ? sampleSizePerArm(t0, t0 * k) : null };
  }
  return {
    variant: "test",
    label: EXPERIMENT_INFO[key].test,
    since: new Date(sinceMs).toISOString(),
    until: row.forced_until,
    ended: untilMs !== null && now >= untilMs,
    days: span / DAY_MS,
    before,
    after,
    rates,
    price,
  };
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;

/**
 * The referrals test (card 14): the invite card is kept only if its arm brings friends who sign up (p < 0.05 against
 * control, which has no card) and the free reels it hands out don't cost trials or payments (neither significantly
 * lower in test). Either one significantly lower: control wins, whatever the friends brought. Called at 50 people per arm.
 */
function referralVerdict(arms: ArmStats[], ready: boolean, significance: { metric: string; control: number; test: number; p: number | null }[], need: string): Verdict {
  const [c, t] = arms;
  const main = significance.find((x) => x.metric === REFERRAL_METRIC) ?? significance[0];
  const worse = significance.filter((x) => x !== main && x.p !== null && x.p < 0.05 && x.test < x.control);
  const nums = `${t.broughtFriend} of ${t.exposed} in test brought a friend who signed up (${t.friendsSignedUp} friends, ${t.friendRewarded} paid out); control ${c.broughtFriend} of ${c.exposed}${main.p !== null ? ` (p = ${main.p.toFixed(2)})` : ""}.`;
  const guard = significance.filter((x) => x !== main).map((x) => `${x.metric}: control ${pct(x.control)}, test ${pct(x.test)}`).join("; ");
  if (!ready) {
    const lead = worse.length ? "control" : main.test > main.control ? "test" : null;
    return { tone: lead ? "leading" : "early", label: lead ? `Too early to call: ${lead} is ahead so far` : "Too early to call", reason: `${nums} ${guard}. Needs about ${need}.` };
  }
  if (worse.length) return { tone: "winner", label: "Winner: control", reason: `${nums} But the invite arm has significantly fewer ${worse.map((x) => (x.metric.startsWith("trial") ? "trials" : "payments")).join(" and ")} per account (${guard}), so the free reels cost more than the friends bring. Force control.` };
  if (main.p !== null && main.p < 0.05 && main.test > main.control) return { tone: "winner", label: "Winner: test", reason: `${nums} Trials and payments aren't significantly lower (${guard}). Force test to show the invite card to everyone.` };
  return { tone: "even", label: main.test > main.control ? "No clear winner yet (test slightly ahead)" : "No clear winner yet", reason: `${nums} ${guard}. Too few invited sign-ups to tell from chance; keep it running.` };
}
const dollars = (c: number) => `$${(c / 100).toFixed(2)}`;

/**
 * The verdict in plain words. The deciding number: revenue per exposed person (price_week), share of loading screens
 * that turned into a watched reel (loading_5s), trials per paywall visitor (card_note, paywall_headline, paywall_terms) or per exposed
 * person (paywall_once). A winner needs enough data (MIN_EXPOSED / MIN_TRIALS) and p < 0.05 (for price_week: the higher
 * revenue per person with paid conversion not significantly worse).
 */
function verdictFor(
  key: ExperimentKey,
  kind: ExperimentKind,
  row: ExperimentRow,
  arms: ArmStats[],
  ready: boolean,
  significance: { metric: string; control: number; test: number; p: number | null }[],
): Verdict {
  const ended = expired(row);
  const forced = isVariant(row.forced_variant) && !ended ? row.forced_variant : null;
  const until = row.forced_until ? new Date(row.forced_until).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " ET" : null;
  if (forced && until) return { tone: "winner", label: `Everyone sees ${forced} until ${until}`, reason: `Set by you: ${EXPERIMENT_INFO[key][forced]} for all new visitors, then it switches back on its own.` };
  if (forced) return { tone: "winner", label: `Winner: ${forced} (set by you)`, reason: `Everyone now sees ${EXPERIMENT_INFO[key][forced]}. Unforce it to split visitors 50/50 again.` };
  if (ended) return { tone: "paused", label: "Ended", reason: `It ended ${until} and everyone sees the original again.` };
  if (!row.enabled) return { tone: "paused", label: "Paused", reason: "Everyone sees the control (the site as before). Results below are from when it ran." };
  const [c, t] = arms;
  if (!c.exposed && !t.exposed) return { tone: "early", label: "Too early to call", reason: "Nobody has been in this test yet in this range." };
  const minExposed = MIN_EXPOSED_FOR[key];
  const need =
    kind === "loading"
      ? `${minExposed} loading screens per arm (now ${c.loadingSeen} and ${t.loadingSeen})`
      : kind === "referral"
        ? `${minExposed} people per arm (now ${c.exposed} and ${t.exposed})`
        : `${minExposed} people and ${MIN_TRIALS} trials per arm (now ${c.exposed}/${c.trialStarted} and ${t.exposed}/${t.trialStarted})`;
  if (kind === "referral") return referralVerdict(arms, ready, significance, need);
  if (key === "price_week") {
    const lead = t.revenuePerExposedCents > c.revenuePerExposedCents ? t : t.revenuePerExposedCents < c.revenuePerExposedCents ? c : null;
    const nums = `Revenue per person: control ${dollars(c.revenuePerExposedCents)} (${EXPERIMENT_INFO.price_week.control}), test ${dollars(t.revenuePerExposedCents)} (${EXPERIMENT_INFO.price_week.test}).`;
    if (!ready) return { tone: "early", label: lead ? `Too early to call: ${lead.variant} is ahead so far` : "Too early to call", reason: `${nums} Needs about ${need}.` };
    const paid = significance.find((s) => s.metric.startsWith("paid"));
    const lostBuyers = paid && paid.p !== null && paid.p < 0.05 && lead && (lead.variant === "test" ? paid.test < paid.control : paid.control < paid.test);
    if (lead && !lostBuyers) return { tone: "winner", label: `Winner: ${lead.variant}`, reason: `${nums} It earns more per visitor without significantly fewer paying.` };
    return { tone: "even", label: "No clear winner yet", reason: `${nums} The higher price loses significantly more buyers, so neither clearly earns more.` };
  }
  const main = kind === "loading" ? significance[0] : key === "paywall_once" ? significance[0] : (significance[2] ?? significance[0]);
  const lead = main.test > main.control ? "test" : main.test < main.control ? "control" : null;
  const nums = `${main.metric}: control ${pct(main.control)}, test ${pct(main.test)}${main.p !== null ? ` (p = ${main.p.toFixed(2)})` : ""}.`;
  if (!ready) return { tone: lead ? "leading" : "early", label: lead ? `Too early to call: ${lead} is ahead so far` : "Too early to call", reason: `${nums} Needs about ${need}.` };
  if (lead && main.p !== null && main.p < 0.05) return { tone: "winner", label: `Winner: ${lead}`, reason: `${nums} The difference is unlikely to be chance (p < 0.05). Force ${lead} to show it to everyone.` };
  return { tone: "even", label: lead ? `No clear winner yet (${lead} slightly ahead)` : "No clear winner yet", reason: `${nums} The gap could still be chance; keep it running.` };
}
