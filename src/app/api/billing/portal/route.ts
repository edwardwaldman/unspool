import { siteUrl } from "@/lib/config";
import { error, json } from "@/lib/http";
import { claimRate } from "@/lib/rate";
import { getStripe, manageConfiguration, stripeConfigured } from "@/lib/stripe";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Sign in first.", { code: "auth" });
  if (!stripeConfigured()) return error(503, "Payments aren't set up yet.");
  if (!viewer.profile?.stripe_customer_id) return error(400, "No billing account yet.");
  if ((await claimRate(`portal:${viewer.userId}`, 20, 3600)) !== true) return error(429, "Too many tries. Try again in a few minutes.");
  const origin = siteUrl(new URL(req.url).origin);
  try {
    const session = await getStripe().billingPortal.sessions.create({
      customer: viewer.profile.stripe_customer_id,
      // If the pinned setup can't be made (Stripe refuses a field), billing still opens rather than failing.
      configuration: await manageConfiguration(origin).catch((err) => (console.error("[portal] pinned configuration failed", (err as Error).message), undefined)),
      return_url: `${origin}/profile`,
    });
    return json({ url: session.url });
  } catch (err) {
    console.error("[portal] failed", (err as Error).message);
    return error(502, "Couldn't open billing. Try again in a minute.");
  }
}
