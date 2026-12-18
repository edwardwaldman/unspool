import { uploadsPaused } from "@/lib/moderation";
import { ACCEPTED_EXTENSIONS, LIMITS, MAX_FILE_BYTES, extensionOf, isAccepted, supabaseConfigured } from "@/lib/config";
import { fitFileName } from "@/lib/upload-rules";
import { error, json, notConfigured } from "@/lib/http";
import { isOwnerDevice } from "@/lib/owner-passkey";
import { appSettings, pipelineFlags } from "@/lib/settings";
import { adminClient } from "@/lib/supabase/admin";
import { entitlementFor, tierOf, topupBalance } from "@/lib/credits";
import { claimRate } from "@/lib/rate";
import { MAX_SETTING_UP, maySetUpAnother } from "@/lib/rate-guard";
import { claimUsage, freeDocumentUsed } from "@/lib/usage";
import { canStartNow } from "@/lib/queue";
import { refineTopicTitle } from "@/lib/claude";
import { clientIpHash, getViewer } from "@/lib/viewer";
import { dispatch } from "@/lib/jobs";
import { PROMPT_FILE, flushTimings, recordTiming } from "@/lib/pipeline";
import { after } from "next/server";
import { topicKey } from "@/lib/topic-reuse";
import { PROMPT_MAX_CHARS, isPastedDocument, promptTitle, tidyPrompt } from "@/lib/prompt-text";
import { plainTitle } from "@/lib/schema";

const ANON_PREVIEWS_PER_BROWSER = 3;
const ANON_PREVIEWS_PER_NETWORK = 6;

export const dynamic = "force-dynamic";
// Pipeline flag inline_process_start: a typed topic is processed after this response, with the job route's time.
export const maxDuration = 300;

/**
 * A warm-up: the browser asks for this when someone starts choosing a file or typing a topic (warmUploads in
 * upload-store.ts), so the POST below lands on a running instance instead of starting one. Nothing is read or written.
 */
export function GET() {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

/** Create a document row and a signed upload URL; the browser uploads straight to Supabase Storage. */
export async function POST(req: Request) {
  const received = Date.now();
  if (!supabaseConfigured) return notConfigured();
  const body = (await req.json().catch(() => null)) as { fileName?: string; size?: number; type?: string; testOne?: boolean; prompt?: string } | null;
  // A typed prompt ("photosynthesis for AP Bio") instead of a file: the reels come from web research.
  const prompt = typeof body?.prompt === "string" ? tidyPrompt(body.prompt) : null;
  if (prompt !== null && (prompt.length < 3 || prompt.length > PROMPT_MAX_CHARS)) {
    return error(400, prompt.length < 3 ? "Type a topic to study." : "That's too long to paste. Upload it as a file instead.");
  }
  // A long paste is a document (used as it is); a short one is a topic to research.
  const pasted = prompt !== null && isPastedDocument(prompt);
  // Long names keep their extension when cut (fitFileName): cut blindly, a 209-character "...v2.pdf" lost its ".pdf".
  const fileName = prompt !== null ? promptTitle(prompt) : typeof body?.fileName === "string" ? fitFileName(body.fileName) : undefined;
  const size = prompt !== null ? Buffer.byteLength(prompt) : Number(body?.size ?? 0);
  if (prompt === null) {
    if (!fileName || !isAccepted(fileName)) {
      return error(400, `Unsupported file. Try ${ACCEPTED_EXTENSIONS.join(", ").toUpperCase()}.`);
    }
    // A whole, positive number of bytes (a negative or fractional "size" used to pass this check).
    if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_FILE_BYTES) return error(400, "Files must be under 50 MB.");
  }
  if (!fileName) return error(400, "Type a topic to study.");

  const viewer = await getViewer();
  const ipHash = await clientIpHash();
  const db = adminClient();
  const docId = crypto.randomUUID();
  // Burst limit: starting reel after reel in a few minutes (going in and out of the loading screen, spamming
  // random topics) is stopped for a little while. Each start runs research and the writer, so it costs money.
  // The owner's account and the networks the owner uses are never limited, so testing stays free of it.
  // The owner's own browser (marked when they open the owner panel) is trusted for testing; their network isn't.
  // The owner's own networks (where the owner was signed in recently, remembered by the owner panel and Studio) are
  // trusted for testing too, so a private window or another browser on the owner's wifi isn't stopped by the free
  // limits. The owner asked for this; it lifts the limits for others on the same network while the owner uses it.
  const ownerDevice = (await isOwnerDevice()) || (ipHash !== "" && (await appSettings()).ownerNetworks.includes(ipHash));
  const trusted = viewer.isOwner || viewer.ownerUnlimited || ownerDevice;
  if (!trusted) {
    // A few documents being read, researched and planned at once per account (each of those runs is paid whatever the
    // credits): a slow batch can't pile up more on top. Counted while the burst limits are checked (no added wait).
    const settingUp = viewer.userId ? maySetUpAnother(viewer.userId).catch(() => true) : Promise.resolve(true);
    const wait = await burstWait(viewer.userId, ipHash);
    if (wait) return error(429, `You're starting reels too fast. Try again in ${wait}.`, { code: "slow_down" });
    if (!(await settingUp)) {
      return error(429, `You already have ${MAX_SETTING_UP} uploads being set up. Try again when one of them is ready.`, { code: "slow_down" });
    }
  }
  // Repeated uploads that broke the content rules: uploads stop for this account (signed out: this network).
  if (await uploadsPaused(viewer.userId, viewer.userId ? null : ipHash)) {
    return error(403, "Uploads are paused on this account because recent uploads broke Unspool's content rules.", { code: "content_rules" });
  }
  const SIGN_UP = "Create a free account to unspool your document.";
  if (!viewer.userId) {
    // Signed out: a few preview documents per browser and per network a day, made so they can see their first
    // reel before signing up. It's tied to the anonymous cookie and attached to the account at sign-up
    // (/api/auth/claim, /auth/callback). Anything more needs the account.
    if (!viewer.anonToken) return error(401, SIGN_UP, { code: "auth" });
    // The owner testing signed out (a network they've used as owner) is never stopped by the preview limits.
    if (ownerDevice) return createDocument(db, viewer, docId, ipHash, prompt, pasted, fileName, size, body, received);
    // A few a day per browser, not one ever: someone who closed the sign-up card and wants to try another topic
    // got sent straight back to sign-up, which felt broken.
    const { count } = await db
      .from("documents")
      .select("id", { count: "exact", head: true })
      .is("user_id", null)
      .eq("anon_token", viewer.anonToken)
      .gt("created_at", new Date(Date.now() - 24 * 3600e3).toISOString());
    // Out of free signed-out tries: say so, so the sign-up card explains itself instead of appearing out of nowhere.
    const USED = "You've used today's free tries without an account. Make one free account to keep going.";
    if ((count ?? 0) >= ANON_PREVIEWS_PER_BROWSER) return error(401, USED, { code: "auth" });
    // A few per network a day, not one: schools and phone carriers put many students behind one address, and with
    // a limit of 1 everyone after the first went straight to the sign-up wall without seeing their reel.
    const ok = await claimUsage({ kind: "upload", scope: "user_or_ip", limit: ANON_PREVIEWS_PER_NETWORK, userId: null, ipHash, documentId: docId });
    if (ok === null) return error(503, "Uploads are briefly unavailable. Try again in a minute.");
    if (!ok) return error(401, USED, { code: "auth" });
    return createDocument(db, viewer, docId, ipHash, prompt, pasted, fileName, size, body, received);
  }

  // Free accounts get one document, ever (counted from the upload ledger, so deleting it doesn't give it back),
  // unless the owner has switched on open access.
  const owner = viewer.ownerUnlimited;
  const settings = await appSettings();
  let oneFree = !owner && !viewer.subscribed && !settings.openAccess;
  // The owner's own browser is trusted for testing: fresh accounts made in it are limited per account only.
  const ownerNetwork = ownerDevice;
  // Bought credits are what they bought: a free account with top-up credits left can keep unspooling.
  let paidByTopup = false;
  if (oneFree && (await freeDocumentUsed(viewer.userId))) {
    if ((await topupBalance(entitlementFor(viewer.profile).subject)) === 0) {
      // No refusal: the upload joins the queue and starts when the account's next free reel is allowed
      // (src/lib/queue.ts). Still capped per day, so the queue can't be filled with junk.
      // Per account only, and without the network: it isn't a free first document, so it mustn't count against the
      // next new account on the same wifi.
      const queuedOk = await claimUsage({ kind: "upload", scope: "user", limit: LIMITS.freeUploadsPerDay, userId: viewer.userId, ipHash: null, documentId: docId });
      if (queuedOk === null) return error(503, "Uploads are briefly unavailable. Try again in a minute.");
      if (!queuedOk) return error(429, "You've queued today's uploads. Upgrade, or try again tomorrow.", { code: "limit" });
      // And across the network: extra free accounts on one connection don't multiply the queue.
      if (!ownerDevice && (await claimRate(`queued:${ipHash}`, LIMITS.freeQueuedPerNetwork, 86400)) !== true) {
        return error(429, "Too many free uploads from this network today. Upgrade, or try again tomorrow.", { code: "limit" });
      }
      // A free reel is available now and nothing is waiting or being made: start it straight away (it opens its reels)
      // instead of saying it's queued and dropping them in the Studio.
      if (await canStartNow(viewer)) return createDocument(db, viewer, docId, ipHash, prompt, pasted, fileName, size, body, received);
      return createDocument(db, viewer, docId, ipHash, prompt, pasted, fileName, size, body, received, true);
    }
    oneFree = false;
    paidByTopup = true;
  }

  // Daily upload limits to keep AI costs in check. Claimed atomically in a ledger that deleting a
  // document or account doesn't shrink; free accounts are also capped per IP so new accounts don't reset it.
  const perAccount = viewer.subscribed || paidByTopup || ownerNetwork;
  const scope = perAccount ? "user" : oneFree ? "first_user_or_ip" : "user_or_ip";
  // A $0 trial gets a trial-sized day (each upload is a paid read, research and plan, whatever its credits): it used
  // to get the full 40 a day of a paying plan.
  const trialing = viewer.subscribed && entitlementFor(viewer.profile).trialing;
  // Ultra (paid, not on the trial) has no daily upload limit (Dec 8 2026: "unlimited uploads and searches" on the
  // paywall): its reels are still bounded by its weekly credits, so the cost is too.
  const unlimited = viewer.subscribed && !trialing && tierOf(viewer.profile) === "ultra";
  const limit = owner || unlimited ? 1_000_000 : viewer.subscribed ? (trialing ? LIMITS.trialUploadsPerDay : LIMITS.subscriberUploadsPerDay) : scope === "first_user_or_ip" ? LIMITS.freeFirstDocsPerNetwork : LIMITS.freeUploadsPerDay;
  const allowed = await claimUsage({
    kind: "upload",
    // first_user_or_ip re-checks "never uploaded" under the same lock, so parallel requests can't each get a free document.
    scope,
    limit,
    userId: viewer.userId,
    // Paid and per-account uploads are recorded without the network, so a subscriber's uploads never use up the
    // free documents of other people on the same wifi (a Pro sibling's three uploads blocked the free one's first).
    ipHash: scope === "user" ? null : ipHash,
    documentId: docId,
  });
  if (allowed === null) return error(503, "Uploads are briefly unavailable. Try again in a minute.");
  if (!allowed) {
    return error(
      429,
      trialing
        ? `Free trial mode doesn't support more than ${LIMITS.trialUploadsPerDay} uploads a day. Try again tomorrow, or keep going with Pro.`
        : perAccount
        ? "You've hit today's upload limit. Try again tomorrow."
        : "Too many free documents from this network today. Upgrade, or try again tomorrow.",
      { code: "limit" },
    );
  }

  return createDocument(db, viewer, docId, ipHash, prompt, pasted, fileName, size, body, received);
}

/** Insert the document and either store the typed prompt and start, or hand back a signed upload URL for the file. */
async function createDocument(
  db: ReturnType<typeof adminClient>,
  viewer: Awaited<ReturnType<typeof getViewer>>,
  /** Chosen before the upload is claimed, so the ledger row names its document (refunds give back exactly that one). */
  docId: string,
  ipHash: string | null,
  prompt: string | null,
  pasted: boolean,
  fileName: string,
  size: number,
  body: { testOne?: unknown } | null,
  /** When the request arrived: its checks are timed ("accept", up to the document's row). */
  received: number,
  /** Wait in the free queue instead of starting (a free account past its free document). */
  queued = false,
) {
  const ext = prompt !== null ? "txt" : extensionOf(fileName);
  // A typed topic gets a cleaned-up title straight away ("ap boo" → "AP Biology"); pasted notes are named later. Asked
  // for now and awaited after the prompt is stored (it used to hold up everything else, about a second, while the
  // visitor watched a greyed-out box); it's still saved, with its reuse key, before the document starts.
  const titled: Promise<string | null> =
    prompt !== null && !pasted
      ? pipelineFlags()
          .then((f) => refineTopicTitle(prompt, f.content_check_low_effort ? { lowEffort: f.content_check_low_effort } : {}))
          .catch(() => null)
      : Promise.resolve(null);
  // Where the pipeline reads it: known up front, so it's saved with the row (it used to be a second update).
  const path = prompt !== null ? `${docId}/${PROMPT_FILE}` : `${docId}/source.${ext}`;
  // A file's signed upload slot doesn't need the row: asked for alongside the insert (one round trip less before the
  // browser can start sending). Unused, it's never handed out.
  const signing = prompt === null ? db.storage.from("documents").createSignedUploadUrl(path).catch((err: unknown) => ({ data: null, error: err })) : null;
  const { data: doc, error: insErr } = await db
    .from("documents")
    .insert({
      id: docId,
      user_id: viewer.userId,
      anon_token: viewer.userId ? null : viewer.anonToken,
      ip_hash: ipHash,
      file_name: fileName,
      file_type: prompt !== null ? (pasted ? "paste" : "prompt") : ext,
      file_size: size,
      status: prompt !== null ? (queued ? "queued" : "uploaded") : "uploading",
      file_path: path,
      queued,
      // Owner test mode: make reel 1 only, then one at a time on request (owner panel).
      ...(body?.testOne === true && viewer.isOwner ? { test_mode: true } : {}),
    })
    .select("id")
    .single();
  if (insErr || !doc) return error(500, "Couldn't start the upload.");
  // The checks before the row (sign-in, limits, bursts): not in the pipeline's own timings, which start at the row.
  recordTiming(doc.id, "accept", Date.now() - received, `type=${prompt !== null ? (pasted ? "paste" : "prompt") : ext}${queued ? " queued=1" : ""}`);
  after(flushTimings);

  if (prompt !== null) {
    // Nothing to upload: store the prompt where the pipeline reads it, and start straight away.
    const { error: upErr } = await db.storage.from("documents").upload(path, new Blob([prompt], { type: "text/plain" }), { contentType: "text/plain" });
    if (upErr) {
      await db.from("documents").delete().eq("id", doc.id);
      return error(500, "Couldn't start. Try again.");
    }
    // A typed topic's cleaned-up title, then what was typed as lookup keys: the same topic typed again reuses these
    // reels (src/lib/topic-reuse.ts). The keys are saved on their own so a failure there can never stop the upload.
    // Never rejects.
    const titleAndKeys = async () => {
      if (pasted) return;
      const topicTitle = await titled;
      await db.from("documents").update({ title: topicTitle === null ? null : plainTitle(topicTitle) || null }).eq("id", doc.id);
      const { error: keyErr } = await db.from("documents").update({ prompt_key: topicKey(prompt), topic_key: topicKey(topicTitle) }).eq("id", doc.id);
      if (keyErr) console.error("[uploads] saving the topic keys failed", keyErr.message);
    };
    const inline = !queued && (await pipelineFlags()).inline_process_start === true;
    if (inline) {
      // Processed in this invocation (inline_process_start): it starts at once and waits for the title and keys only
      // where it first reads them (the reuse lookup, timed as "keys_wait"), so the title call is no longer awaited before
      // it starts ("start" was 0.8 s with it, Dec 11). The same saves, in the same order, before anything reads them.
      const saving = titleAndKeys().catch((err) => console.error("[uploads] saving the topic title failed", err));
      await dispatch({ name: "process", documentId: doc.id }, { inline: true, ready: saving });
      return json({ documentId: doc.id, started: true });
    }
    await titleAndKeys().catch((err) => console.error("[uploads] saving the topic title failed", err));
    if (queued) return json({ documentId: doc.id, queued: true });
    await dispatch({ name: "process", documentId: doc.id });
    return json({ documentId: doc.id, started: true });
  }

  const { data: signed, error: signErr } = (await signing) ?? { data: null, error: null };
  if (signErr || !signed) {
    await db.from("documents").delete().eq("id", doc.id);
    return error(500, "Couldn't start the upload.");
  }

  return json({ documentId: doc.id, path, token: signed.token, ...(queued ? { queued: true } : {}) });
}

/** Starts allowed in a short window, per account and per network: [count, minutes]. */
const BURSTS: [number, number][] = [
  [4, 5],
  [12, 60],
];

/**
 * How long to wait ("a few minutes", "an hour") when this account or network is over a burst limit, else null.
 * Counted in the rate ledger, atomically: it used to count document rows, so deleting documents reset it, and parallel
 * requests all read the same count before any of them was saved.
 */
async function burstWait(userId: string | null, ipHash: string | null) {
  // Signed in: this account's own starts only (a classroom starting reels together on one wifi blocked everyone,
  // paying students too). Signed out: the network's.
  const who = userId ? `u:${userId}` : ipHash ? `n:${ipHash}` : null;
  if (!who) return null;
  for (const [max, minutes] of BURSTS) {
    const ok = await claimRate(`burst${minutes}:${who}`, max, minutes * 60);
    // A failed check counts as "wait": it must not switch the limit off.
    if (ok !== true) return minutes >= 60 ? "an hour" : "a few minutes";
  }
  return null;
}
