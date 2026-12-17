import { engagementSwitches } from "@/lib/streak-switches";

// The same for everyone (no cookies, no viewer): served from the cache and read again at most once a minute, so the
// reel player can ask on every page without a function run each time.
export const revalidate = 60;

/** Which learning and habit features are on (src/lib/streak-switches.ts). All false until the owner turns one on. */
export async function GET() {
  const s = await engagementSwitches();
  return Response.json(
    { quizWhy: s.quiz_why, quizReview: s.quiz_review, shareCard: s.share_card, streak: s.streak },
    { headers: { "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300" } },
  );
}
