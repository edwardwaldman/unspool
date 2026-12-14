import "server-only";
import { parseDevice } from "./device";
import { excludedFromResults, type ExperimentRow } from "./experiments";
import { EXPERIMENT_INFO, isExperimentKey, isVariant, type ExperimentKey, type Variant } from "./experiments-shared";
import { adminClient } from "./supabase/admin";

// The owner panel's A/B results: for each test and arm, how far each exposed person got, from the visit log, the
// checkout log, the trial table, billing events (paid invoices, trials called off) and top-up purchases.
// A person is an account when we know one (the arm on the profile wins), else a browser (the visitor cookie).
// The owner and owner test accounts are always left out, as are bots.

export const MIN_EXPOSED = 100;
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
};
export type ExperimentResult = {
  key: ExperimentKey;
  name: string;
  enabled: boolean;
  forced: Variant | null;
  startedAt: string | null;
  decides: string;
  arms: ArmStats[];
  /** "too early to call" until each arm has MIN_EXPOSED people and MIN_TRIALS trials. */
  call: { ready: boolean; note: string };
  /** Two-proportion z-tests, test vs control. */
  significance: { metric: string; control: number; test: number; z: number | null; p: number | null }[];
};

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

export async function experimentResults(rows: ExperimentRow[]): Promise<ExperimentResult[]> {
  const db = adminClient();
  const keys = rows.map((r) => r.key).filter(isExperimentKey);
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

    const arms: ArmStats[] = (["control", "test"] as Variant[]).map((variant) => {
      const s: ArmStats = { variant, label: EXPERIMENT_INFO[key][variant], exposed: 0, paywallSeen: 0, tappedTrial: 0, checkoutStarted: 0, trialStarted: 0, cardDeclined: 0, trialCancelled: 0, paid: 0, revenueCents: 0, revenuePerExposedCents: 0 };
      for (const p of people.values()) {
        if (p.excluded || p.variant !== variant) continue;
        s.exposed++;
        const from = p.since - 60_000; // the exposure is logged as the screen opens, a moment before the paywall
        const evs = [...p.visitors].flatMap((vid) => (visitsBy.get(vid) ?? []).flatMap((v) => v.events.map((e) => ({ ...e, at: Date.parse(v.started_at) + (e.t || 0) }))));
        const after = evs.filter((e) => e.at >= from);
        if (after.some((e) => e.name === "paywall_shown" && !(e.detail ?? "").startsWith("free"))) s.paywallSeen++;
        if (after.some((e) => e.name === "checkout_clicked" && /trial/.test(e.detail ?? ""))) s.tappedTrial++;
        if (!p.user) continue;
        const since = (iso: string) => Date.parse(iso) >= from;
        const bill = (billing.get(p.user) ?? []).filter((b) => since(b.at));
        if (bill.some((b) => b.event === "checkout_started")) s.checkoutStarted++;
        if ((trials.get(p.user) ?? []).some(since)) s.trialStarted++;
        if ((declines.get(p.user) ?? []).some(since)) s.cardDeclined++;
        if (bill.some((b) => b.event === "trial_cancelled")) s.trialCancelled++;
        if (bill.some((b) => b.event === "paid" && b.amount > 0)) s.paid++;
        s.revenueCents += bill.filter((b) => b.event === "paid" || b.event === "purchase").reduce((t, b) => t + (b.amount || 0), 0);
      }
      s.revenuePerExposedCents = s.exposed ? s.revenueCents / s.exposed : 0;
      return s;
    });

    const [c, t] = arms;
    const ready = arms.every((a) => a.exposed >= MIN_EXPOSED && a.trialStarted >= MIN_TRIALS);
    const sig = (metric: string, x: (a: ArmStats) => number, n: (a: ArmStats) => number) => {
      const r = twoProportion(x(c), n(c), x(t), n(t));
      return { metric, control: n(c) ? x(c) / n(c) : 0, test: n(t) ? x(t) / n(t) : 0, ...r };
    };
    const significance = [
      sig("trial started / exposed", (a) => a.trialStarted, (a) => a.exposed),
      sig("paid / exposed", (a) => a.paid, (a) => a.exposed),
      ...(key === "card_note" ? [sig("trial started / paywall seen", (a) => a.trialStarted, (a) => a.paywallSeen)] : []),
    ];
    const need = arms.map((a) => `${a.variant}: ${a.exposed}/${MIN_EXPOSED} exposed, ${a.trialStarted}/${MIN_TRIALS} trials`).join(" · ");
    let note = `Too early to call (${need}).`;
    if (ready) {
      const main = key === "price_week" ? null : significance[key === "card_note" ? 2 : 0];
      if (key === "price_week") {
        const lead = t.revenuePerExposedCents >= c.revenuePerExposedCents ? t : c;
        note = `Revenue per exposed visitor: control ${(c.revenuePerExposedCents / 100).toFixed(2)}, test ${(t.revenuePerExposedCents / 100).toFixed(2)} dollars. ${lead.variant} leads. Paid conversion p = ${significance[1].p?.toFixed(3) ?? "–"}.`;
      } else if (main) note = main.p !== null && main.p < 0.05 ? `${main.test > main.control ? "test" : "control"} wins on ${main.metric} (p = ${main.p.toFixed(3)}).` : `No clear difference yet on ${main.metric} (p = ${main.p?.toFixed(3) ?? "–"}).`;
    }
    return {
      key,
      name: EXPERIMENT_INFO[key].name,
      enabled: row.enabled,
      forced: isVariant(row.forced_variant) ? row.forced_variant : null,
      startedAt: row.started_at,
      decides: EXPERIMENT_INFO[key].decides,
      arms,
      call: { ready, note },
      significance,
    };
  });
}
