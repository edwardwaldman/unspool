import { cookies } from "next/headers";
import { supabaseConfigured } from "@/lib/config";
import { experimentResults, isResultRange } from "@/lib/experiment-results";
import { previewCompare } from "@/lib/preview-results";
import { clearExperimentCache, EXP_PREVIEW_COOKIE, experimentConfig } from "@/lib/experiments";
import { EXPERIMENT_KEYS, isExperimentKey, isVariant, PLUS_TEST_CENTS } from "@/lib/experiments-shared";
import { error, json, notConfigured } from "@/lib/http";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { PLANS } from "@/lib/plans";
import { getStripe, priceIdFor, stripeConfigured } from "@/lib/stripe";
import { adminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

// The owner panel's "Experiments" card and the terminal view's box: each A/B test's results by arm, the switches (on /
// off, force a winner) and the owner's own preview of an arm. Owner only.

async function owner() {
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId) return { fail: error(404, "Not found") };
  if (await ownerNeedsUnlock(viewer.realUserId)) return { fail: error(403, "Unlock the owner panel with Face ID.", { code: "locked" }) };
  return { viewer };
}

/** Both price_week prices exist in Stripe at the amounts the site shows (made now if missing; no charge involved). */
async function stripePrices() {
  if (!stripeConfigured()) return null;
  try {
    const stripe = getStripe();
    const out = [];
    for (const [variant, cents] of [["control", PLANS.plus.priceCents], ["test", PLUS_TEST_CENTS]] as const) {
      const p = await stripe.prices.retrieve(await priceIdFor("plus", "week", cents));
      out.push({ variant, expected: cents, unitAmount: p.unit_amount, interval: p.recurring?.interval ?? null, active: p.active, ok: p.unit_amount === cents && p.recurring?.interval === "week" && p.active });
    }
    return out;
  } catch (err) {
    console.error("[owner/experiments] stripe price check failed", err);
    return [{ variant: "error", expected: 0, unitAmount: null, interval: null, active: false, ok: false }];
  }
}

const previewOf = (raw: string | undefined) => Object.fromEntries((raw ?? "").split(",").map((p) => p.split("=")).filter(([k, v]) => isExperimentKey(k) && isVariant(v)));

/** ?range=1d|7d|30d|start (default "start": since each test began). */
export async function GET(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const o = await owner();
  if (o.fail) return o.fail;
  clearExperimentCache();
  const cfg = await experimentConfig();
  const rows = EXPERIMENT_KEYS.map((k) => cfg.get(k)).filter((r): r is NonNullable<typeof r> => Boolean(r));
  const asked = new URL(req.url).searchParams.get("range");
  const range = isResultRange(asked) ? asked : "start";
  // The Stripe price check only matters while the price test is on (it makes the test price if it's missing).
  const priceOn = Boolean(cfg.get("price_week")?.enabled);
  // The signed-out preview's before vs after (shipped to everyone, not a split test): lib/preview-results.ts.
  const [results, prices, signedOut] = await Promise.all([
    experimentResults(rows, range),
    priceOn ? stripePrices() : Promise.resolve(null),
    previewCompare().catch((err) => {
      console.error("[owner/experiments] preview compare failed", err);
      return null;
    }),
  ]);
  return json({ range, results, prices, signedOut, preview: previewOf((await cookies()).get(EXP_PREVIEW_COOKIE)?.value), at: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * { key, enabled?: boolean, forced?: "control" | "test" | null } changes a test for everyone (no deploy);
 * { key, preview: "control" | "test" | null } shows the owner (and owner test accounts on this browser) that arm.
 */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const o = await owner();
  if (o.fail) return o.fail;
  const body = (await req.json().catch(() => ({}))) as { key?: string; enabled?: unknown; forced?: unknown; preview?: unknown };
  if (!isExperimentKey(body.key)) return error(400, "Unknown experiment");
  const key = body.key;
  if ("preview" in body) {
    if (body.preview !== null && !isVariant(body.preview)) return error(400, "Unknown variant");
    const jar = await cookies();
    const cur = previewOf(jar.get(EXP_PREVIEW_COOKIE)?.value) as Record<string, string>;
    if (body.preview === null) delete cur[key];
    else cur[key] = body.preview as string;
    const raw = Object.entries(cur).map(([k, v]) => `${k}=${v}`).join(",");
    if (raw) jar.set(EXP_PREVIEW_COOKIE, raw, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 864e2 });
    else jar.delete(EXP_PREVIEW_COOKIE);
    return json({ preview: cur });
  }
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.enabled === "boolean") update.enabled = body.enabled;
  if ("forced" in body) {
    if (body.forced !== null && !isVariant(body.forced)) return error(400, "Unknown variant");
    update.forced_variant = body.forced;
    update.forced_until = null; // a winner picked here has no end date
  }
  const db = adminClient();
  if (update.enabled === true) {
    const { data } = await db.from("experiments").select("started_at").eq("key", key).maybeSingle<{ started_at: string | null }>();
    if (!data?.started_at) update.started_at = new Date().toISOString();
  }
  const { error: upErr } = await db.from("experiments").update(update).eq("key", key);
  if (upErr) return error(500, "Couldn't save");
  clearExperimentCache();
  return json({ ok: true });
}
