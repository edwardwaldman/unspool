import { tierOf } from "@/lib/credits";
import type { Profile } from "@/lib/viewer";
import { error, json } from "@/lib/http";
import { secretMatches } from "@/lib/jobs";
import { sendPush } from "@/lib/push";
import { queueState } from "@/lib/queue";
import { adminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** The Daily refresh question's day: the same all day, Eastern (studio/page.tsx picks it the same way). */
const easternDay = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/**
 * Whether the account already answered today's Daily refresh, on any device. The Studio records the answer in the
 * visit log (refresh_answered); the answer itself only lives in that browser. A failed read counts as not answered, so
 * the reminder still goes as it did before.
 */
async function answeredRefreshToday(db: ReturnType<typeof adminClient>, userId: string, now = Date.now()) {
  const { data, error: err } = await db
    .from("visits")
    .select("started_at,events")
    .eq("user_id", userId)
    .gte("last_seen_at", new Date(now - 26 * 3600e3).toISOString())
    .contains("events", JSON.stringify([{ name: "refresh_answered" }]))
    .limit(20);
  if (err || !data) return false;
  const today = easternDay(now);
  return data.some((v) => {
    const start = Date.parse(String(v.started_at));
    const events = Array.isArray(v.events) ? (v.events as { t?: unknown; name?: unknown }[]) : [];
    return events.some((e) => e?.name === "refresh_answered" && easternDay(start + (Number(e.t) || 0)) === today);
  });
}

/**
 * Daily (vercel.json cron, mid-afternoon US Eastern): at most one push per account that turned notifications on.
 * A queued upload whose turn has really come gets "ready to make", by the Studio's own rule (queue.ts queueState): a
 * free reel is available and nothing else is being made, or a paid plan. Otherwise an account with reels gets the
 * Daily refresh nudge, unless today's question is already answered. Nothing for accounts with neither.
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
    // The same test the Studio's Ready button uses. This used to count a failed free-reel count as none used and to
    // ignore an upload still being made, so it promised a Ready button the Studio didn't show.
    if (next && (await queueState({ userId, profile: profile ?? null })).ready) {
      const name = (next.title ?? next.file_name ?? "").trim();
      const free = tierOf(profile ?? null) === "free";
      const n = await sendPush(userId, {
        title: free ? "Your free reel is ready ⏰" : "Your upload is ready to make ⏰",
        body: name ? `“${name}” is waiting. Tap Ready to make it.` : "Your queued upload is waiting. Tap Ready to make it.",
        url: "/studio",
        tag: "queue",
      });
      if (n) queuedSent++;
      continue;
    }
    if (done?.length && !(await answeredRefreshToday(db, userId))) {
      const n = await sendPush(userId, { title: "Daily refresh 🧠", body: "Today's question from your spools is waiting. Keep your streak going.", url: "/studio", tag: "refresh" });
      if (n) refreshSent++;
    }
  }
  return json({ ok: true, accounts: users.length, queuedSent, refreshSent });
}
