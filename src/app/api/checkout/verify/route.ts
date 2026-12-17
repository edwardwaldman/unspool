import { error, json } from "@/lib/http";
import { fulfillCheckout, getStripe, stripeConfigured } from "@/lib/stripe";
import { claimRate } from "@/lib/rate";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Can start a reel or a document (src/lib/jobs.ts dispatch); when the job route can't be reached, the job runs after
// this response, in this function: given the job route's time, so it isn't cut off part way and left stuck.
export const maxDuration = 300;

/** Fast path after redirect back from Checkout, so the user doesn't wait on the webhook. */
export async function POST(req: Request) {
  if (!stripeConfigured()) return error(503, "Payments aren't set up yet.");
  const { sessionId } = (await req.json().catch(() => ({}))) as { sessionId?: string };
  if (!sessionId || !/^cs_(live|test)_[A-Za-z0-9]{10,200}$/.test(sessionId)) return error(400, "Invalid session");
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first");
  // Each check is a Stripe request: 30 an hour per person (the page calls it once on the way back from Stripe).
  if ((await claimRate(`verify:${viewer.userId}`, 30, 3600)) !== true) return error(429, "Too many tries. Try again in a few minutes.");
  const session = await getStripe().checkout.sessions.retrieve(sessionId).catch(() => null);
  if (!session) return error(404, "Session not found");
  if ((session.metadata?.user_id ?? session.client_reference_id) !== viewer.userId) return error(403, "Not your session");
  const result = await fulfillCheckout(session);
  return json(result);
}
