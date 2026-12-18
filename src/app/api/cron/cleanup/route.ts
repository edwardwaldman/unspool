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
  await sweepOrphanFiles().catch((err) => console.error("[cleanup] orphan sweep failed", err));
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

/** Remove storage folders ({docId}/...) in the audio and video buckets whose document no longer exists. */
async function sweepOrphanFiles() {
  const db = adminClient();
  const hourAgo = Date.now() - 3600e3;
  for (const bucket of ["audio", "videos"]) {
    const { data: folders } = await db.storage.from(bucket).list("", { limit: 1000 });
    const ids = (folders ?? []).map((f) => f.name).filter((n) => /^[0-9a-f-]{36}$/i.test(n));
    if (!ids.length) continue;
    const { data: docs } = await db.from("documents").select("id").in("id", ids);
    const alive = new Set((docs ?? []).map((d) => d.id as string));
    for (const id of ids) {
      if (alive.has(id)) continue;
      const paths: string[] = [];
      const { data: subs } = await db.storage.from(bucket).list(id, { limit: 200 });
      for (const sub of subs ?? []) {
        const { data: files } = await db.storage.from(bucket).list(`${id}/${sub.name}`, { limit: 200 });
        for (const f of files ?? []) {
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
  const { data: folders } = await db.storage.from("documents").list("", { limit: 1000 });
  const ids = (folders ?? []).map((f) => f.name).filter((n) => /^[0-9a-f-]{36}$/i.test(n));
  if (!ids.length) return;
  const { data: docs } = await db.from("documents").select("id").in("id", ids);
  const alive = new Set((docs ?? []).map((d) => d.id as string));
  for (const id of ids) {
    if (alive.has(id)) continue;
    const { data: files } = await db.storage.from("documents").list(id, { limit: 100 });
    const paths = (files ?? []).filter((f) => !(f.created_at && Date.parse(f.created_at) > hourAgo)).map((f) => `${id}/${f.name}`);
    if (paths.length) await db.storage.from("documents").remove(paths);
  }
}
