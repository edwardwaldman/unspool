import { entitlementFor, tierOf } from "@/lib/credits";
import type { Profile } from "@/lib/viewer";
import { error, json } from "@/lib/http";
import { secretMatches } from "@/lib/jobs";
import { FREE_REELS_PER_DAY } from "@/lib/plans";
import { sendPush } from "@/lib/push";
import { adminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Daily (vercel.json cron, mid-afternoon US Eastern): at most one push per account that turned notifications on.
 * A queued upload whose turn has really come (a free reel is available, or a paid plan) gets "your free reel is
 * ready"; otherwise an account with reels gets the Daily refresh nudge. Nothing for accounts with neither.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !secretMatches(req.headers.get("authorization"), `Bearer ${secret}`)) return error(401, "unauthorized");
  const db = adminClient();
  const { data: subs } = await db.from("push_subscriptions").select("user_id");
  const users = [...new Set((subs ?? []).map((s) => s.user_id as string))];
  let queuedSent = 0, refreshSent = 0;
  for (const userId of users) {
    const [{ data: profile }, { data: queued }, { data: done }] = await Promise.all([
      db.from("profiles").select("*").eq("id", userId).maybeSingle<Profile>(),
      db.from("documents").select("id,title,file_name").eq("user_id", userId).eq("status", "queued").order("created_at", { ascending: true }).limit(1),
      db.from("documents").select("id").eq("user_id", userId).eq("status", "ready").limit(1),
    ]);
    const next = queued?.[0];
    if (next) {
      let ready = tierOf(profile) !== "free";
      if (!ready) {
        const { data: used } = await db.rpc("free_reels_used", { p_subject: entitlementFor(profile, `u:${userId}`).subject });
        ready = (typeof used === "number" ? used : 0) < FREE_REELS_PER_DAY;
      }
      if (ready) {
        const name = (next.title ?? next.file_name ?? "").trim();
        const n = await sendPush(userId, { title: "Your free reel is ready ⏰", body: name ? `“${name}” is waiting. Tap Ready to make it.` : "Your queued upload is waiting. Tap Ready to make it.", url: "/studio", tag: "queue" });
        if (n) queuedSent++;
        continue;
      }
    }
    if (done?.length) {
      const n = await sendPush(userId, { title: "Daily refresh 🧠", body: "Today's question from your spools is waiting. Keep your streak going.", url: "/studio", tag: "refresh" });
      if (n) refreshSent++;
    }
  }
  return json({ ok: true, accounts: users.length, queuedSent, refreshSent });
}
