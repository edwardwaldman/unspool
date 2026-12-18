import { supabaseConfigured } from "@/lib/config";
import { quizWaitSetting } from "@/lib/settings";

// The same for everyone (no cookies, no viewer), so it's prerendered and regenerated at most once a minute: the reel
// player asks once per page load, and the answer comes from the cache, not from this handler or the database.
export const revalidate = 60;

/** How long the end-of-reel quiz waits for a tap (pipeline flag quiz_wait_seconds, src/lib/settings.ts): 0 = off. */
export async function GET() {
  const seconds = supabaseConfigured ? await quizWaitSetting() : 0;
  return Response.json({ seconds }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300" } });
}
