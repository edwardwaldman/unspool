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
// (the credits the pack added). Owner only.

type Row = { user_id: string | null; amount: number | null; currency: string | null; created_at: string; stripe_session_id: string };

export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId) return error(404, "Not found");
  if (await ownerNeedsUnlock(viewer.realUserId)) return error(403, "Unlock the owner panel with Face ID.", { code: "locked" });
  const db = adminClient();
  const { data, error: err } = await db.from("purchases").select("user_id,amount,currency,created_at,stripe_session_id").eq("kind", "topup").order("created_at", { ascending: false }).limit(100);
  if (err) return error(500, "Couldn't read purchases");
  const rows = (data ?? []) as Row[];
  const users = [...new Set(rows.map((r) => r.user_id).filter((x): x is string => Boolean(x)))];
  const sessions = rows.map((r) => r.stripe_session_id);
  const [{ data: profiles }, { data: ledger }] = await Promise.all([
    users.length ? db.from("profiles").select("id,email,tier").in("id", users) : Promise.resolve({ data: [] }),
    sessions.length ? db.from("credit_events").select("stripe_session_id,topup_delta").in("stripe_session_id", sessions) : Promise.resolve({ data: [] }),
  ]);
  const who = new Map(((profiles ?? []) as { id: string; email: string | null; tier: string | null }[]).map((p) => [p.id, p]));
  const credits = new Map(((ledger ?? []) as { stripe_session_id: string; topup_delta: number }[]).map((l) => [l.stripe_session_id, l.topup_delta]));
  const purchases = rows.map((r) => {
    const p = r.user_id ? who.get(r.user_id) : undefined;
    const added = credits.get(r.stripe_session_id) ?? TOPUP_PACKS.find((k) => k.priceCents === r.amount)?.credits ?? null;
    return { at: r.created_at, cents: r.amount ?? 0, currency: (r.currency ?? "usd").toUpperCase(), credits: added, email: p?.email ?? null, tier: p?.tier ?? null, test: excludedFromResults(p?.email) };
  });
  const real = purchases.filter((p) => !p.test);
  const since = (days: number) => real.filter((p) => Date.parse(p.at) >= Date.now() - days * 864e5);
  const total = (xs: typeof real) => xs.reduce((n, p) => n + p.cents, 0);
  return json({ purchases, totals: { today: { count: since(1).length, cents: total(since(1)) }, week: { count: since(7).length, cents: total(since(7)) }, all: { count: real.length, cents: total(real) } } }, { headers: { "Cache-Control": "no-store" } });
}
