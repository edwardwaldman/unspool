import type { DocumentRow } from "./db-types";
import { FREE_REEL_INTERVAL_MIN, FREE_REELS_PER_DAY, PLANS, TIERS, TOPUP, TRIAL, type Tier } from "./plans";
import type { UsageDTO } from "./spool-types";
import { LIMITS } from "./config";
import { claimRate } from "./rate";
import { adminClient } from "./supabase/admin";
import { resolveExperiments, whoFromProfile, type ExperimentWho } from "./experiments";
import { plusWeekCents } from "./experiments-shared";
import { isSubscribed, ownerUnlimited, withStoredView, type Profile } from "./viewer";

// Server-side credit accounting. All checks and writes happen in SQL (claim_credits, claim_free_reel,
// refund_reel_credit) under a per-subject advisory lock; this file only resolves who pays and how much.

export type Entitlement = {
  tier: Tier;
  trialing: boolean;
  trialEndsAt: string | null;
  /** Ledger subject: 'u:<user id>' (or 'ip:<hash>' for documents without an owner). */
  subject: string;
  /** Credits for the current billing period (weekly on paid tiers; 0 on free). */
  allowance: number;
  periodStart: string;
  resetsAt: string;
};

const monthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
const nextMonthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
/** Monday 00:00 UTC of this week: the fallback period for a paid profile whose period isn't synced yet. */
const weekStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)));

export function tierOf(profile: Profile | null): Tier {
  if (ownerUnlimited(profile)) return "ultra";
  const paid: Tier = !isSubscribed(profile) ? "free" : profile!.tier && profile!.tier !== "free" ? profile!.tier : "plus"; // the old single subscription is Plus
  // A plan the owner granted, or what they pay for, whichever is higher: a comp Plus account that bought Ultra got Ultra
  // charged and stayed on Plus.
  const comp = profile?.comp_tier;
  return comp && TIERS.indexOf(comp) > TIERS.indexOf(paid) ? comp : paid;
}

export function entitlementFor(profile: Profile | null, fallbackSubject?: string | null): Entitlement {
  const paidTier = tierOf(profile);
  // On the free trial the account gets the trial's features (Ultra), whatever plan it turns into afterwards (Pro).
  const onTrial = paidTier !== "free" && !profile?.comp_tier && profile?.subscription_status === "trialing" && !ownerUnlimited(profile);
  const tier: Tier = onTrial ? TRIAL.features : paidTier;
  // An owner test view gets its own ledger, so it starts like a real account of that tier instead of
  // inheriting the owner's unlimited spending (which would show a Plus view as already used up).
  const subject = profile ? `u:${profile.id}${profile.view_as ? `:view:${profile.view_as}` : ""}` : fallbackSubject ?? "ip:unknown";
  // The owner tests without limits: Ultra features and effectively unlimited credits every week.
  if (profile && ownerUnlimited(profile)) {
    return { tier, trialing: false, trialEndsAt: null, subject, allowance: 1_000_000, periodStart: weekStart().toISOString(), resetsAt: new Date(weekStart().getTime() + 7 * 864e5).toISOString() };
  }
  const trialing = onTrial;
  if (tier === "free" || !profile?.current_period_start || profile?.comp_tier) {
    return {
      tier,
      trialing,
      trialEndsAt: trialing ? profile?.current_period_end ?? null : null,
      subject,
      allowance: trialing ? TRIAL.maxReels : PLANS[tier].credits,
      periodStart: (tier === "free" ? monthStart() : weekStart()).toISOString(),
      resetsAt:
        (tier !== "free" && profile?.current_period_end) ||
        (tier === "free" ? nextMonthStart() : new Date(weekStart().getTime() + 7 * 864e5)).toISOString(),
    };
  }
  // Yearly plans: the paid period is a year, but credits reset every 7 days from its start.
  if (profile.billing_interval === "year") {
    const start = new Date(profile.current_period_start).getTime();
    const week = 7 * 864e5;
    const sliceStart = start + Math.max(0, Math.floor((Date.now() - start) / week)) * week;
    return {
      tier,
      trialing,
      trialEndsAt: null,
      subject,
      allowance: PLANS[tier].credits,
      periodStart: new Date(sliceStart).toISOString(),
      resetsAt: new Date(sliceStart + week).toISOString(),
    };
  }
  return {
    tier,
    trialing,
    trialEndsAt: trialing ? profile.current_period_end : null,
    subject,
    // During the free trial the user gets Plus limits, capped so a trial can't be farmed. After a mid-week upgrade,
    // the pro-rata allowance for this period (what was actually paid for), never more than the plan's own.
    allowance: trialing
      ? Math.min(TRIAL.maxReels, PLANS[tier].credits)
      : profile.allowance_override != null && profile.allowance_period && Date.parse(profile.allowance_period) === Date.parse(profile.current_period_start)
        ? Math.min(profile.allowance_override, PLANS[tier].credits)
        : PLANS[tier].credits,
    periodStart: new Date(profile.current_period_start).toISOString(),
    resetsAt: profile.current_period_end ?? nextMonthStart().toISOString(),
  };
}

/** The ledger subject that pays for a document. */
export const subjectForDoc = (doc: Pick<DocumentRow, "user_id" | "ip_hash">) =>
  doc.user_id ? `u:${doc.user_id}` : `ip:${doc.ip_hash ?? "unknown"}`;

export async function ownerEntitlement(doc: Pick<DocumentRow, "user_id" | "ip_hash">): Promise<Entitlement> {
  if (!doc.user_id) return entitlementFor(null, subjectForDoc(doc));
  const { data } = await adminClient().from("profiles").select("*").eq("id", doc.user_id).maybeSingle<Profile>();
  return entitlementFor(withStoredView(data ?? null), subjectForDoc(doc));
}

/** Top-up credits left for a ledger subject (bought packs never expire, on any tier). */
export async function topupBalance(subject: string): Promise<number> {
  const { data } = await adminClient().rpc("credit_balance", { p_subject: subject, p_period_start: weekStart().toISOString() });
  const row = (Array.isArray(data) ? data[0] : data) as { topup?: number } | null;
  return Math.max(0, row?.topup ?? 0);
}

/** What the usage meter shows. */
export async function usageFor(ent: Entitlement, profile: Profile | null, who?: ExperimentWho): Promise<UsageDTO> {
  const db = adminClient();
  const [{ data: bal }, { data: freeUsed }, exp] = await Promise.all([
    db.rpc("credit_balance", { p_subject: ent.subject, p_period_start: ent.periodStart }),
    db.rpc("free_reels_used", { p_subject: ent.subject }),
    // The A/B arms (price_week sets Plus's weekly price below: the same one the checkout charges).
    resolveExperiments(who ?? whoFromProfile(profile)),
  ]);
  const row = (Array.isArray(bal) ? bal[0] : bal) as { used?: number; topup?: number } | null;
  const used = Math.max(0, row?.used ?? 0);
  return {
    tier: ent.tier,
    trialing: ent.trialing,
    trialEndsAt: ent.trialEndsAt,
    // Same rule as /api/checkout: one trial per account, and none after any earlier subscription.
    trialEligible: Boolean(profile) && !profile?.trial_used && !profile?.stripe_subscription_id && ent.tier === "free",
    allowance: ent.allowance,
    used,
    left: Math.max(0, ent.allowance - used),
    topup: Math.max(0, row?.topup ?? 0),
    resetsAt: ent.resetsAt,
    freeUsedToday: typeof freeUsed === "number" ? freeUsed : 0,
    freePerDay: FREE_REELS_PER_DAY,
    freeIntervalMin: FREE_REEL_INTERVAL_MIN,
    prices: {
      plus: { cents: plusWeekCents(exp.variants.price_week), credits: PLANS.plus.credits },
      pro: { cents: PLANS.pro.priceCents, credits: PLANS.pro.credits },
      ultra: { cents: PLANS.ultra.priceCents, credits: PLANS.ultra.credits },
    },
    topupCents: TOPUP.priceCents,
    topupCredits: TOPUP.credits,
    exp: exp.variants,
  };
}

/**
 * Pay for a freshly planned document: paid tiers reserve one credit per planned reel (as many as they
 * have); free accounts spend top-ups they bought, else get reel 1 from the daily free allowance. Returns how many reels are funded.
 */
/**
 * Free reels a day across every account on one network. The daily free allowance is per account, so making accounts
 * multiplied it; this caps the network (generously: a school or a carrier puts many real students on one address).
 */
async function networkAllowsFreeReel(ipHash: string | null | undefined) {
  if (!ipHash) return true;
  return (await claimRate(`freereel:${ipHash}`, LIMITS.freeReelsPerNetwork, 86400)) === true;
}

/**
 * `noTopup`: the caller has just read this free account's top-up balance as 0 (an early reel 1, which is only saved
 * early when there are no top-up credits): not read a second time, one round trip less before reel 1 starts.
 */
export async function fundPlannedDocument(documentId: string, ent: Entitlement, planned: number, ipHash?: string | null, opts: { noTopup?: boolean } = {}): Promise<number> {
  const db = adminClient();
  if (ent.tier === "free") {
    // A free account that bought a top-up spends it here (every reel it covers), before the free drip.
    if (!opts.noTopup && (await topupBalance(ent.subject)) > 0) {
      const { data: paid, error: paidErr } = await db.rpc("claim_credits", {
        p_subject: ent.subject,
        p_document_id: documentId,
        p_requested: planned,
        p_allowance: 0,
        p_period_start: ent.periodStart,
      });
      if (paidErr) console.error("[credits] claim_credits (top-up) failed", paidErr);
      if (typeof paid === "number" && paid > 0) return paid;
    }
    if (!(await networkAllowsFreeReel(ipHash))) return 0;
    const { data, error } = await db.rpc("claim_free_reel", {
      p_subject: ent.subject,
      p_document_id: documentId,
      // Signed out (no owner, so the subject is the network): reel 1 is the preview the upload was let in for, and the
      // upload already limits those (a few per browser and per network a day). Held to an account's 3 free reels a day
      // as well, the 4th visitor on a shared wifi sat through the whole loading screen and then got a locked reel 1 and
      // the sign-up card. The per-network cap above still bounds it.
      p_daily_limit: ent.subject.startsWith("ip:") ? LIMITS.freeReelsPerNetwork : FREE_REELS_PER_DAY,
      p_interval_min: FREE_REEL_INTERVAL_MIN,
      p_first: true,
    });
    if (error) console.error("[credits] claim_free_reel failed", error);
    return data === "ok" ? 1 : 0;
  }
  const { data, error } = await db.rpc("claim_credits", {
    p_subject: ent.subject,
    p_document_id: documentId,
    p_requested: planned,
    p_allowance: ent.allowance,
    p_period_start: ent.periodStart,
  });
  if (error) console.error("[credits] claim_credits failed", error);
  // The free sample's reels all spent: it ends here (lib/sample-trial.ts). Imported late: sample-trial imports stripe.ts,
  // which imports this file.
  if (ent.trialing) await (await import("./sample-trial")).endSampleIfUsed(ent);
  return typeof data === "number" ? data : 0;
}

export type UnlockResult = { status: "ok" | "wait" | "cap" | "done" | "none" | "error"; granted: number };

/** Unlock the next free reel of a document (FREE_REEL_INTERVAL_MIN timer, daily cap). Generates it on demand. */
export async function unlockFreeReel(doc: DocumentRow, ent: Entitlement, ipHash?: string | null): Promise<UnlockResult> {
  // null: no network limit (the owner testing); not given: the network the document was uploaded from.
  if (!(await networkAllowsFreeReel(ipHash === undefined ? doc.ip_hash : ipHash))) return { status: "cap", granted: 0 };
  const { data, error } = await adminClient().rpc("claim_free_reel", {
    p_subject: ent.subject,
    p_document_id: doc.id,
    p_daily_limit: FREE_REELS_PER_DAY,
    p_interval_min: FREE_REEL_INTERVAL_MIN,
    p_first: false,
  });
  if (error || typeof data !== "string") {
    console.error("[credits] claim_free_reel failed", error);
    return { status: "error", granted: 0 };
  }
  if (data !== "ok") return { status: data as UnlockResult["status"], granted: 0 };
  await queueFunded(doc.id);
  return { status: "ok", granted: 1 };
}

/** Spend credits (this period's allowance, then top-ups) on the rest of a document's reels. */
export async function unlockWithCredits(doc: Pick<DocumentRow, "id" | "reel_count" | "credit_reels">, ent: Entitlement): Promise<UnlockResult> {
  const want = Math.max(0, (doc.reel_count ?? 0) - (doc.credit_reels ?? 0));
  if (!want) return { status: "done", granted: 0 };
  const { data, error } = await adminClient().rpc("claim_credits", {
    p_subject: ent.subject,
    p_document_id: doc.id,
    p_requested: want,
    p_allowance: ent.tier === "free" ? 0 : ent.allowance,
    p_period_start: ent.periodStart,
  });
  if (error || typeof data !== "number") {
    console.error("[credits] claim_credits failed", error);
    return { status: "error", granted: 0 };
  }
  if (data > 0) await queueFunded(doc.id);
  if (ent.trialing) await (await import("./sample-trial")).endSampleIfUsed(ent);
  return { status: data > 0 ? "ok" : "none", granted: data };
}

async function queueFunded(documentId: string) {
  const db = adminClient();
  await db.from("documents").update({ status: "scripting" }).eq("id", documentId).eq("status", "ready");
  const { queueRemainingReels } = await import("./pipeline");
  await queueRemainingReels(documentId, { includeFirst: true });
}

/** Give back a reel's credit once it has failed for good. Idempotent. */
export async function refundReel(reelId: string) {
  const { error } = await adminClient().rpc("refund_reel_credit", { p_reel_id: reelId });
  if (error) console.error("[credits] refund_reel_credit failed", reelId, error);
}

/** The client view of the viewer, with their usage meter. */
export async function viewerDTO(viewer: import("./viewer").Viewer): Promise<import("./spool-types").ViewerDTO> {
  const [usage, madeReel] = await Promise.all([
    viewer.userId ? usageFor(entitlementFor(viewer.profile), viewer.profile, viewer).catch(() => null) : null,
    viewer.userId ? hasMadeReel(viewer.userId) : Promise.resolve(false),
  ]);
  return { signedIn: Boolean(viewer.userId), email: viewer.email, subscribed: viewer.subscribed, usage, madeReel };
}

/**
 * Accounts known to have made a reel. Once made, the answer stays yes (the tab it shows is harmless even if every
 * spool is later deleted), so it isn't looked up again on this instance: the spool route asks on every refresh.
 */
const madeReel = new Set<string>();

/** Has any of this account's reels been made yet? (On a lookup error, say yes: never hide the tab by mistake.) */
async function hasMadeReel(userId: string) {
  if (madeReel.has(userId)) return true;
  // One row is enough to know: an exact count read every ready reel of the account (`limit` doesn't cap a count).
  const { data, error } = await adminClient()
    .from("reels")
    .select("id, documents!inner(user_id)")
    .eq("status", "ready")
    .eq("documents.user_id", userId)
    .limit(1);
  if (error) return true;
  const made = (data?.length ?? 0) > 0;
  if (made) {
    if (madeReel.size >= 50_000) madeReel.clear();
    madeReel.add(userId);
  }
  return made;
}
