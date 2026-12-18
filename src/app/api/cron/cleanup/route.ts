import { refreshBlockedEmailDomains } from "@/lib/blocked-email";
import { LIMITS } from "@/lib/config";
import { error, json } from "@/lib/http";
import { secretMatches } from "@/lib/jobs";
import { sendLifecycleEmails } from "@/lib/lifecycle";
import { STRIKE_DAYS } from "@/lib/moderation";
import { deleteDocument } from "@/lib/spool";
import { adminClient } from "@/lib/supabase/admin";
import { repairVoiceless } from "@/lib/voice-repair";
import { reconcileStaleSubscriptions } from "@/lib/stripe";
import { sendMissedWelcomes } from "@/lib/welcome-email";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Daily (vercel.json cron): delete anonymous uploads that were never unlocked after 7 days, and old visits. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !secretMatches(req.headers.get("authorization"), `Bearer ${secret}`)) {
    return error(401, "unauthorized");
  }
  const cutoff = new Date(Date.now() - LIMITS.anonymousRetentionDays * 864e5).toISOString();
  const began = Date.now();
  let deleted = 0;
  // In batches until none are left (or most of the run's time is used): a single batch of 200 a day fell behind for
  // good once more than 200 anonymous uploads a day came in, and their files were kept far past the 7 days.
  for (let batch = 0; batch < 20 && Date.now() - began < 120_000; batch++) {
    const { data } = await adminClient()
      .from("documents")
      .select("id,file_path")
      .is("user_id", null)
      .eq("unlocked", false)
      .lt("created_at", cutoff)
      .limit(200);
    for (const doc of data ?? []) await deleteDocument(doc);
    deleted += data?.length ?? 0;
    if ((data?.length ?? 0) < 200) break;
  }
  // Rate-limit ledger: only the last 24h is ever counted.
  // Usage log: rows go after 3 days, except an account's upload rows, which are what enforce "one free document
  // per account". Those are kept for the life of the account but stripped of the hashed IP and document link.
  const usageCutoff = new Date(Date.now() - 3 * 864e5).toISOString();
  // Content-rule strikes count for STRIKE_DAYS (30): they were deleted after 3 days with everything else, so the
  // "3 strikes in 30 days pauses uploads" rule could never trigger for strikes more than 3 days apart.
  await adminClient().from("usage_events").delete().lt("created_at", usageCutoff).neq("kind", "content_blocked").or("kind.neq.upload,user_id.is.null");
  await adminClient().from("usage_events").delete().eq("kind", "content_blocked").lt("created_at", new Date(Date.now() - (STRIKE_DAYS + 1) * 864e5).toISOString());
  // Rate-limit hits: the longest window is a day.
  await adminClient().from("rate_hits").delete().lt("at", new Date(Date.now() - 2 * 864e5).toISOString());
  await adminClient().from("usage_events").update({ ip_hash: null, document_id: null }).lt("created_at", usageCutoff).eq("kind", "upload").not("user_id", "is", null);
  // Visit log (raw IPs): kept 90 days, as the privacy policy says.
  await adminClient().from("visits").delete().lt("started_at", new Date(Date.now() - 90 * 864e5).toISOString());
  // Temp-mail domains from the published list, so they can't make accounts (src/lib/blocked-email.ts). Quick, so it
  // runs before the slow steps below that can use up the rest of the run's time.
  const blockedEmails = await refreshBlockedEmailDomains().catch((err) => console.error("[cleanup] temp-mail list refresh failed", err));
  // Files left behind by a document deleted while its reels were still being made (a voice clip written just after
  // the delete listed the folder): any audio or video folder whose document is gone, and that's over an hour old.
  // At most 60 s, and never past 150 s into the run, so the steps after it keep their time (voice repair needs 70 s).
  await sweepOrphanFiles(Math.min(Date.now() + 60_000, began + 150_000)).catch((err) => console.error("[cleanup] orphan sweep failed", err));
  // Subscriptions Stripe never told us about (a missed webhook): re-read them so plans and the owner panel are right.
  await reconcileStaleSubscriptions().catch((err) => console.error("[cleanup] subscription reconcile failed", err));
  // Welcome emails that failed to send, or sign-ups confirmed after their sign-in step: another go once a day.
  const welcomes = await sendMissedWelcomes().catch((err) => {
    console.error("[cleanup] welcome retry failed", err);
    return 0;
  });
  // Lifecycle emails ("Your reels are waiting", "Pick up where you left off": src/lib/lifecycle.ts). Off unless the
  // owner turns on app_settings.lifecycle_emails (one read, then nothing); on, at most 45 s of this run.
  const lifecycle = await sendLifecycleEmails(Math.max(0, Math.min(45_000, began + 200_000 - Date.now())));
  // Reels saved without all of their voiceover (voice service was down): add it now if the service works again. Its
  // budget is what's left of this run's 300 s after the steps above (they can take over 120 s), so a reel is never
  // cut off half-saved when the platform stops the function.
  const left = began + 285_000 - Date.now();
  await repairVoiceless(40, left).catch((err) => console.error("[cleanup] voice repair failed", err));
  return json({ deleted, blockedEmails, welcomes, lifecycle });
}

/**
 * Top-level folder names that are document ids, in the form the app writes them and Postgres returns them (lowercase):
 * so no odd name fails a lookup, and a name in another case is left alone rather than missing its document's row.
 */
const DOC_FOLDER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Names per listing page, pages per bucket (20,000 folders), and document ids per lookup. */
const PAGE = 1000;
const MAX_PAGES = 20;
const LOOKUP_IDS = 100;

/**
 * Remove storage folders ({docId}/...) in the audio, videos and documents buckets whose document no longer exists.
 * Fails closed: a folder counts as orphaned only when every lookup for its bucket worked and its document wasn't found.
 * A failed listing or lookup is never read as "no documents" (it used to be, which made every listed folder look
 * orphaned).
 */
async function sweepOrphanFiles(stopAt: number) {
  const db = adminClient();
  const hourAgo = Date.now() - 3600e3;
  for (const bucket of ["audio", "videos"]) {
    for (const id of (await orphanFolders(bucket, stopAt)) ?? []) {
      if (Date.now() > stopAt) break;
      const paths: string[] = [];
      const { data: subs, error: subsError } = await db.storage.from(bucket).list(id, { limit: 200 });
      // A listing that failed is skipped (tried again on the next run), never taken for an empty folder.
      if (subsError || !subs) {
        console.error(`[cleanup] orphan sweep: listing a ${bucket} folder failed; skipped`, subsError?.message);
        continue;
      }
      for (const sub of subs) {
        const { data: files, error: filesError } = await db.storage.from(bucket).list(`${id}/${sub.name}`, { limit: 200 });
        if (filesError || !files) {
          console.error(`[cleanup] orphan sweep: listing a ${bucket} folder failed; skipped`, filesError?.message);
          continue;
        }
        for (const f of files) {
          // Still being written a moment ago: leave it for the next run (its document may be mid-creation).
          if (f.created_at && Date.parse(f.created_at) > hourAgo) continue;
          paths.push(`${id}/${sub.name}/${f.name}`);
        }
      }
      if (paths.length) await db.storage.from(bucket).remove(paths);
    }
  }
  // Uploaded originals ({docId}/source.ext, one level): a file sent through a signed upload link after its document
  // was deleted landed here and was never removed (uploads were only swept from the audio and video buckets).
  for (const id of (await orphanFolders("documents", stopAt)) ?? []) {
    if (Date.now() > stopAt) break;
    const { data: files, error: filesError } = await db.storage.from("documents").list(id, { limit: 100 });
    if (filesError || !files) {
      console.error("[cleanup] orphan sweep: listing a documents folder failed; skipped", filesError?.message);
      continue;
    }
    const paths = files.filter((f) => !(f.created_at && Date.parse(f.created_at) > hourAgo)).map((f) => `${id}/${f.name}`);
    if (paths.length) await db.storage.from("documents").remove(paths);
  }
}

/**
 * The {docId} folders at the top of `bucket` whose document is gone, or null when that can't be known for sure (a
 * listing or a lookup failed, or the sweep's time ran out): then nothing is removed from the bucket in this run.
 */
async function orphanFolders(bucket: string, stopAt: number): Promise<string[] | null> {
  const db = adminClient();
  const skip = (why: string, err?: { message: string } | null) => {
    console.error(`[cleanup] orphan sweep: ${why} for ${bucket}; nothing removed from it this run`, err?.message ?? "");
    return null;
  };
  const ids = new Set<string>();
  // Page by page: a listing stops at 1,000 names, and the folders after the first 1,000 were never looked at.
  for (let page = 0; page < MAX_PAGES; page++) {
    if (Date.now() > stopAt) return skip("out of time listing folders");
    const { data: folders, error: listError } = await db.storage.from(bucket).list("", { limit: PAGE, offset: page * PAGE });
    if (listError || !folders) return skip("listing failed", listError);
    for (const f of folders) if (DOC_FOLDER.test(f.name)) ids.add(f.name);
    if (folders.length < PAGE) break;
  }
  const all = [...ids];
  const alive = new Set<string>();
  // A few ids at a time: they go in the request URL, and the API gateway refuses a URL past its length limit.
  for (let i = 0; i < all.length; i += LOOKUP_IDS) {
    if (Date.now() > stopAt) return skip("out of time looking up documents");
    const { data: docs, error: lookupError } = await db.from("documents").select("id").in("id", all.slice(i, i + LOOKUP_IDS));
    if (lookupError || !Array.isArray(docs)) return skip("document lookup failed", lookupError);
    for (const d of docs) alive.add(d.id as string);
  }
  const orphans = all.filter((id) => !alive.has(id));
  console.log(`[cleanup] orphan sweep: ${bucket}: ${all.length} folders, ${orphans.length} without a document`);
  return orphans;
}
