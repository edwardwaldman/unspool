import { supabaseConfigured } from "@/lib/config";
import { excludedFromResults } from "@/lib/experiments";
import { error, json, notConfigured } from "@/lib/http";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { TOPUP_PACKS } from "@/lib/plans";
import { adminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

// The owner panel's "Credit purchases": every top-up bought (Dec 15 2026: one was bought and nobody noticed), newest
// first, with when, which pack and who. From public.purchases (one row per paid Stripe checkout) and the credit ledger
// (the credits the pack added, and what a refund or dispute took back). Owner only.

type Row = { user_id: string | null; amount: number | null; currency: string | null; created_at: string; stripe_session_id: string };
type Ledger = { stripe_session_id: string; topup_delta: number };

/** Rows listed; the totals count every top-up. */
const LISTED = 100;
const PAGE = 1000;
/** "2026-12-06": the calendar day in Eastern time, as everywhere else in the owner panel. */
const easternDay = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const chunks = <T,>(xs: T[], n = 150) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId) return error(404, "Not found");
  if (await ownerNeedsUnlock(viewer.realUserId)) return error(403, "Unlock the owner panel with Face ID.", { code: "locked" });
  const db = adminClient();
  // Every top-up, in pages: "all" used to count only the newest 100.
  const rows: Row[] = [];
  for (let page = 0; page < 50; page++) {
    const { data, error: err } = await db
      .from("purchases")
      .select("user_id,amount,currency,created_at,stripe_session_id")
      .eq("kind", "topup")
      .order("created_at", { ascending: false })
      .order("stripe_session_id")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (err) return error(500, "Couldn't read purchases");
    rows.push(...((data ?? []) as Row[]));
    if (!data || data.length < PAGE) break;
  }
  const users = [...new Set(rows.map((r) => r.user_id).filter((x): x is string => Boolean(x)))];
  const who = new Map<string, { id: string; email: string | null; tier: string | null }>();
  for (const ids of chunks(users)) {
    const { data } = await db.from("profiles").select("id,email,tier").in("id", ids);
    for (const p of (data ?? []) as { id: string; email: string | null; tier: string | null }[]) who.set(p.id, p);
  }
  // A refund or dispute takes the pack's credits back with a ledger row keyed "<session>:refund..." or "<session>:dispute"
  // (lib/stripe.ts revokePayment): the money it gave back comes off the totals.
  const { data: back } = await db.from("credit_events").select("stripe_session_id,topup_delta").eq("kind", "topup").lt("topup_delta", 0).like("stripe_session_id", "%:%").limit(5000);
  const reversed = new Map<string, { taken: number; dispute: boolean }>();
  for (const l of (back ?? []) as Ledger[]) {
    const [session, why] = l.stripe_session_id.split(":");
    if (why !== "refund" && why !== "dispute") continue;
    const r = reversed.get(session) ?? { taken: 0, dispute: false };
    r.taken += -(Number(l.topup_delta) || 0);
    r.dispute ||= why === "dispute";
    reversed.set(session, r);
  }
  // The credits each pack added: for the rows listed, and for the reversed ones (to know what share went back).
  const known = new Set(rows.map((r) => r.stripe_session_id));
  const want = [...new Set([...rows.slice(0, LISTED).map((r) => r.stripe_session_id), ...[...reversed.keys()].filter((s) => known.has(s))])];
  const credits = new Map<string, number>();
  for (const ids of chunks(want)) {
    const { data } = await db.from("credit_events").select("stripe_session_id,topup_delta").in("stripe_session_id", ids);
    for (const l of (data ?? []) as Ledger[]) credits.set(l.stripe_session_id, l.topup_delta);
  }
  const all = rows.map((r) => {
    const p = r.user_id ? who.get(r.user_id) : undefined;
    const added = credits.get(r.stripe_session_id) ?? TOPUP_PACKS.find((k) => k.priceCents === r.amount)?.credits ?? null;
    const rev = reversed.get(r.stripe_session_id);
    // A dispute takes the whole pack; a partial refund the share of credits it took back (rounded up there, so this
    // can read a cent or two high on a partial refund).
    const share = !rev ? 0 : rev.dispute || !added ? 1 : Math.min(1, rev.taken / added);
    const cents = r.amount ?? 0;
    return { at: r.created_at, cents, refundedCents: Math.round(cents * share), currency: (r.currency ?? "usd").toUpperCase(), credits: added, email: p?.email ?? null, tier: p?.tier ?? null, test: excludedFromResults(p?.email) };
  });
  const real = all.filter((p) => !p.test);
  // Today: the Eastern calendar day (it used to be the last 24 hours, so last night's top-up read as today's).
  const today = easternDay(Date.now());
  const sums = (xs: typeof real) => ({ count: xs.length, cents: xs.reduce((n, p) => n + p.cents - p.refundedCents, 0), refundedCents: xs.reduce((n, p) => n + p.refundedCents, 0) });
  const totals = {
    today: sums(real.filter((p) => easternDay(Date.parse(p.at)) === today)),
    week: sums(real.filter((p) => Date.parse(p.at) >= Date.now() - 7 * 864e5)),
    all: sums(real),
  };
  return json({ purchases: all.slice(0, LISTED), totals }, { headers: { "Cache-Control": "no-store" } });
}
