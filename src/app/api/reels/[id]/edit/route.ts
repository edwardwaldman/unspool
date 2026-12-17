import { supabaseConfigured } from "@/lib/config";
import { entitlementFor } from "@/lib/credits";
import { error, json, notConfigured } from "@/lib/http";
import { dispatch } from "@/lib/jobs";
import { ContentBlockedError, enforceContentRules } from "@/lib/moderation";
import { loadReelWithDoc, ownerCanPlay } from "@/lib/shares";
import { canEditReels } from "@/lib/studio";
import { adminClient } from "@/lib/supabase/admin";
import { claimRate } from "@/lib/rate";
import { limitPaidWork } from "@/lib/rate-guard";
import { dropDownload } from "@/lib/reel-download";
import { clientIpHash, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

const MAX_LEN = 300;
/** Edits a day per account. A failed edit gives its credit back, so without this one account could keep the writer
 * and the voice busy all day on edits built to fail, for free. */
const EDITS_PER_DAY = 40;

/** Owner-only, Pro and Ultra: rewrite one reel the way they ask. Body: { request: string }. Costs one credit (this period's allowance, then top-ups), refunded if the edit fails. */
export async function POST(req: Request, ctx: RouteContext<"/api/reels/[id]/edit">) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in to edit reels");
  if (!canEditReels(viewer)) return error(403, "Editing reels is a Pro feature. Upgrade to Pro to edit.", { code: "pro_required" });
  const found = await loadReelWithDoc((await ctx.params).id);
  if (!found || found.doc.user_id !== viewer.userId) return error(404, "Not found");
  const { reel, doc } = found;

  const body = (await req.json().catch(() => ({}))) as { request?: unknown };
  const request = typeof body.request === "string" ? body.request.replace(/\s+/g, " ").trim() : "";
  if (request.length < 3) return error(400, "Say what you'd like changed");
  if (request.length > MAX_LEN) return error(400, `Keep it under ${MAX_LEN} characters`);
  if (!(await ownerCanPlay(doc, reel, viewer))) return error(403, "Only reels you can play can be edited");

  // Counted before anything runs, and never given back (unlike the credit).
  const allowed = viewer.ownerUnlimited ? true : await claimRate(`edit:${viewer.userId}`, EDITS_PER_DAY, 86400);
  if (allowed === null) return error(503, "Editing is briefly unavailable. Try again in a minute.");
  if (!allowed) return error(429, "That's a lot of edits for one day. Try again tomorrow.", { code: "limit" });
  // And per network: several accounts on one connection don't multiply the daily edits.
  const net = await limitPaidWork("edit", viewer, await clientIpHash());
  if (!net.ok) return error(net.status, net.message, { code: "limit" });
  // The request goes to the writer and then the voice: it gets the same content check as an upload.
  try {
    await enforceContentRules(request, { id: doc.id, user_id: viewer.userId, ip_hash: null });
  } catch (e) {
    if (e instanceof ContentBlockedError) return error(400, "That change goes against Unspool's content rules.", { code: "content_rules" });
    return error(503, "Editing is briefly unavailable. Try again in a minute.");
  }

  const db = adminClient();
  // Claim the reel only if it's still ready (no double edits).
  const { data: claimed } = await db
    .from("reels")
    .update({ status: "pending", edit_request: request, attempts: 0, error: null })
    .eq("id", reel.id)
    .eq("status", "ready")
    .select("id")
    .maybeSingle();
  if (!claimed) return error(409, "This reel is already being updated");
  const ent = entitlementFor(viewer.profile);
  const { data: paid, error: rpcErr } = await db.rpc("claim_edit_credit", {
    p_subject: ent.subject,
    p_reel_id: reel.id,
    p_document_id: doc.id,
    p_allowance: ent.tier === "free" ? 0 : ent.allowance,
    p_period_start: ent.periodStart,
  });
  if (rpcErr || paid !== true) {
    await db.from("reels").update({ status: "ready", edit_request: null }).eq("id", reel.id);
    if (rpcErr) console.error("[edit] claim_edit_credit failed", rpcErr);
    return error(402, "You're out of credits. Top up to keep editing.");
  }
  await db.from("reel_edits").insert({ reel_id: reel.id, user_id: viewer.userId, request });
  // Its old recording would keep showing what the edit removed.
  await dropDownload(reel.id);
  await dispatch({ name: "reel", reelId: reel.id });
  return json({ ok: true }, { status: 202 });
}
