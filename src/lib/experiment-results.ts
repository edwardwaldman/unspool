import "server-only";
import { parseDevice } from "./device";
import { excludedFromResults, expired, type ExperimentRow } from "./experiments";
import { EXPERIMENT_INFO, EXPERIMENT_KIND, isExperimentKey, isVariant, type ExperimentKey, type Variant } from "./experiments-shared";
import { adminClient } from "./supabase/admin";

// The owner panel's A/B results: for each test and arm, how far each exposed person got, from the visit log, the
// checkout log, the trial table, billing events (paid invoices, trials called off) and top-up purchases.
// A person is an account when we know one (the arm on the profile wins), else a browser (the visitor cookie).
// The owner and owner test accounts are always left out, as are bots.

export const MIN_EXPOSED = 100;
/** Paywall tests decided on trials per paywall visitor (not per exposed person). */
const PER_PAYWALL_SEEN = new Set<ExperimentKey>(["card_note", "paywall_headline", "paywall_terms"]);
export const MIN_TRIALS = 10;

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
  kind: "paywall" | "loading";
  arms: ArmStats[];
  daily: DayPoint[];
  /** "too early to call" until each arm has MIN_EXPOSED people and MIN_TRIALS trials. */
  call: { ready: boolean; note: string };
  /** The verdict in plain words, with the reason (what the owner reads first). */
  verdict: Verdict;
  /** Two-proportion z-tests, test vs control. */
  significance: { metric: string; control: number; test: number; z: number | null; p: number | null }[];
  /** paywall_terms only: the same arms read within each price_week arm (a 2x2), since the line shows the price. */
  byPrice?: PriceSplit;
};
/** One price_week arm's people in a paywall test's two arms (paywall_terms). */
export type PriceCell = { price: Variant; priceLabel: string; arms: ArmStats[]; significance: { metric: string; control: number; test: number; p: number | null }; ready: boolean; note: string };
export type PriceSplit = { cells: PriceCell[]; /** Exposed people with no price_week arm on record (left out of the 2x2). */ unknownPrice: number; note: string };

type Assignment = { experiment: string; visitor_id: string; user_id: string | null; variant: string; assigned_at: string };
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

export async function experimentResults(rows: ExperimentRow[], range: ResultRange = "start"): Promise<ExperimentResult[]> {
  const fromMs = range === "1d" ? Date.now() - DAY_MS : range === "7d" ? Date.now() - 7 * DAY_MS : range === "30d" ? Date.now() - 30 * DAY_MS : 0;
  const db = adminClient();
  // price_week's assignments too: paywall_terms is read split by the price each person was shown.
  const keys = [...new Set([...rows.map((r) => r.key).filter(isExperimentKey), "price_week"])];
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
  }

  // Each browser's price_week arm (the price its paywall showed), for the paywall_terms price split.
  const priceArmByVisitor = new Map<string, Variant>();
  for (const a of assignments) if (a.experiment === "price_week" && isVariant(a.variant)) priceArmByVisitor.set(a.visitor_id, a.variant);

  return rows.filter((r) => isExperimentKey(r.key)).map((row) => {
    const key = row.key as ExperimentKey;
    // One person per account (else per browser): their arm, when they were first exposed, and their browsers.
    const people = new Map<string, { variant: Variant; since: number; visitors: Set<string>; user: string | null; excluded: boolean }>();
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
    const days = new Map<string, DayPoint>();
    type Person = typeof people extends Map<string, infer P> ? P : never;
    // `only`: a subset of people (the price split); `daysTo`: where the daily chart is counted (the main arms only).
    const armStats = (variant: Variant, only: (p: Person) => boolean = () => true, daysTo: Map<string, DayPoint> = new Map()): ArmStats => {
      const days = daysTo;
      const s: ArmStats = { variant, label: EXPERIMENT_INFO[key][variant], exposed: 0, paywallSeen: 0, tappedTrial: 0, checkoutStarted: 0, trialStarted: 0, cardDeclined: 0, trialCancelled: 0, paid: 0, revenueCents: 0, revenuePerExposedCents: 0, loadingSeen: 0, reelAfterLoading: 0, leftNoReel: 0 };
      for (const p of people.values()) {
        if (p.excluded || p.variant !== variant || p.since < fromMs || !only(p)) continue;
        s.exposed++;
        const dayKey = easternDay(p.since);
        const day = days.get(dayKey) ?? { day: dayKey, control: { exposed: 0, converted: 0 }, test: { exposed: 0, converted: 0 } };
        days.set(dayKey, day);
        day[variant].exposed++;
        const before = { trial: s.trialStarted, reel: s.reelAfterLoading };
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
          if (kind === "loading" ? s.reelAfterLoading > before.reel : s.trialStarted > before.trial) day[variant].converted++;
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
        converted();
      }
      s.revenuePerExposedCents = s.exposed ? s.revenueCents / s.exposed : 0;
      return s;
    };
    const arms: ArmStats[] = (["control", "test"] as Variant[]).map((variant) => armStats(variant, undefined, days));

    const [c, t] = arms;
    // Enough to call: the paywall tests need ~100 people and 10+ trials per arm; the loading test ~100 loading screens.
    const ready = kind === "loading" ? arms.every((a) => a.loadingSeen >= MIN_EXPOSED) : arms.every((a) => a.exposed >= MIN_EXPOSED && a.trialStarted >= MIN_TRIALS);
    const sig = (metric: string, x: (a: ArmStats) => number, n: (a: ArmStats) => number) => {
      const r = twoProportion(x(c), n(c), x(t), n(t));
      return { metric, control: n(c) ? x(c) / n(c) : 0, test: n(t) ? x(t) / n(t) : 0, ...r };
    };
    const significance =
      kind === "loading"
        ? [sig("watched a reel / loading screens", (a) => a.reelAfterLoading, (a) => a.loadingSeen), sig("trial started / exposed", (a) => a.trialStarted, (a) => a.exposed)]
        : [
            sig("trial started / exposed", (a) => a.trialStarted, (a) => a.exposed),
            sig("paid / exposed", (a) => a.paid, (a) => a.exposed),
            ...(PER_PAYWALL_SEEN.has(key) ? [sig("trial started / paywall seen", (a) => a.trialStarted, (a) => a.paywallSeen)] : []),
          ];
    const need = arms.map((a) => (kind === "loading" ? `${a.variant}: ${a.loadingSeen}/${MIN_EXPOSED} loading screens` : `${a.variant}: ${a.exposed}/${MIN_EXPOSED} exposed, ${a.trialStarted}/${MIN_TRIALS} trials`)).join(" · ");
    let note = `Too early to call (${need}).`;
    if (ready) {
      const main = key === "price_week" ? null : significance[PER_PAYWALL_SEEN.has(key) ? 2 : 0];
      if (key === "price_week") {
        const lead = t.revenuePerExposedCents >= c.revenuePerExposedCents ? t : c;
        note = `Revenue per exposed visitor: control ${(c.revenuePerExposedCents / 100).toFixed(2)}, test ${(t.revenuePerExposedCents / 100).toFixed(2)} dollars. ${lead.variant} leads. Paid conversion p = ${significance[1].p?.toFixed(3) ?? "–"}.`;
      } else if (main) note = main.p !== null && main.p < 0.05 ? `${main.test > main.control ? "test" : "control"} wins on ${main.metric} (p = ${main.p.toFixed(3)}).` : `No clear difference yet on ${main.metric} (p = ${main.p?.toFixed(3) ?? "–"}).`;
    }
    const verdict = verdictFor(key, kind, row, arms, ready, significance);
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
        const cellArms = (["control", "test"] as Variant[]).map((v) => armStats(v, (p) => priceOf(p) === price));
        const [cc, ct] = cellArms;
        const r = twoProportion(cc.trialStarted, cc.paywallSeen, ct.trialStarted, ct.paywallSeen);
        const significance = { metric: "trial started / paywall seen", control: cc.paywallSeen ? cc.trialStarted / cc.paywallSeen : 0, test: ct.paywallSeen ? ct.trialStarted / ct.paywallSeen : 0, p: r.p };
        const cellReady = cellArms.every((a) => a.exposed >= MIN_EXPOSED && a.trialStarted >= MIN_TRIALS);
        const need = cellArms.map((a) => `${a.variant} ${a.exposed}/${MIN_EXPOSED} people, ${a.trialStarted}/${MIN_TRIALS} trials`).join("; ");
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
        : `The samples are too small to read by price yet: each of the 4 cells needs about ${MIN_EXPOSED} people and ${MIN_TRIALS} trials, about 4 times what the whole test needs. Until then, read the combined result above.`;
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
      ...(byPrice ? { byPrice } : {}),
    };
  });
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
const dollars = (c: number) => `$${(c / 100).toFixed(2)}`;

/**
 * The verdict in plain words. The deciding number: revenue per exposed person (price_week), share of loading screens
 * that turned into a watched reel (loading_5s), trials per paywall visitor (card_note, paywall_headline, paywall_terms) or per exposed
 * person (paywall_once). A winner needs enough data (MIN_EXPOSED / MIN_TRIALS) and p < 0.05 (for price_week: the higher
 * revenue per person with paid conversion not significantly worse).
 */
function verdictFor(
  key: ExperimentKey,
  kind: "paywall" | "loading",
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
  const need = kind === "loading" ? `${MIN_EXPOSED} loading screens per arm (now ${c.loadingSeen} and ${t.loadingSeen})` : `${MIN_EXPOSED} people and ${MIN_TRIALS} trials per arm (now ${c.exposed}/${c.trialStarted} and ${t.exposed}/${t.trialStarted})`;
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
