import { supabaseConfigured } from "@/lib/config";
import { json } from "@/lib/http";
import { localDay, validTimeZone } from "@/lib/streak";
import { recordStudyDay, readStreak } from "@/lib/streak-store";
import { engagementSwitches } from "@/lib/streak-switches";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

// The account study streak (src/lib/streak.ts). Off (the default) or before its table exists, both methods answer
// { on: false } and nothing is read or written. Days are the person's own calendar days: the browser sends its time
// zone name, which only decides which date "now" is (another zone can only pick a date it is somewhere on Earth right
// now, so at worst a streak gains a day: nothing else rests on it).

async function signedInWithStreak() {
  if (!supabaseConfigured || !(await engagementSwitches()).streak) return null;
  return (await getViewer()).userId;
}

/** GET ?tz=Europe/Prague: { on: true, streak } for a signed-in account, else { on: false }. */
export async function GET(req: Request) {
  const userId = await signedInWithStreak();
  if (!userId) return json({ on: false });
  const tz = validTimeZone(new URL(req.url).searchParams.get("tz")) ?? "UTC";
  const streak = await readStreak(userId, localDay(new Date(), tz));
  return streak ? json({ on: true, streak }) : json({ on: false });
}

/** POST { tz }: today (in that zone) counts as studied. Called when a reel is watched to its end or a quiz answered. */
export async function POST(req: Request) {
  const userId = await signedInWithStreak();
  if (!userId) return json({ on: false });
  const body = (await req.json().catch(() => null)) as { tz?: unknown } | null;
  const day = localDay(new Date(), validTimeZone(body?.tz) ?? "UTC");
  return json({ on: true, saved: await recordStudyDay(userId, day), day });
}
