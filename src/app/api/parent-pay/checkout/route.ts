import { supabaseConfigured, siteUrl } from "@/lib/config";
import { error, json } from "@/lib/http";
import { startParentCheckout } from "@/lib/parent-pay";
import { isParentCode } from "@/lib/parent-pay-shared";
import { clientIpHash } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * The button on /pay/<code> (components/billing/ask-parent-button.tsx): a Stripe Checkout for the student's account,
 * or why not. JSON, and the page sends the browser on, as the student's own checkout does: a form posted here and
 * redirected to Stripe would be stopped by the site's Content-Security-Policy (form-action 'self' covers redirects).
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { code?: unknown };
  if (!isParentCode(body.code)) return error(404, "This link doesn't work.", { code: "invalid" });
  if (!supabaseConfigured) return error(503, "Paying by link isn't available right now.", { code: "off" });
  try {
    const r = await startParentCheckout(body.code, siteUrl(new URL(req.url).origin), await clientIpHash());
    if ("url" in r) return json({ url: r.url });
    return error(r.fail === "busy" ? 429 : r.fail === "unavailable" || r.fail === "off" ? 503 : 409, "Couldn't open checkout.", { code: r.fail });
  } catch (err) {
    const e = err as { type?: string; code?: string; message?: string };
    console.error("[parent-pay] checkout failed", e?.type, e?.code, e?.message);
    return error(502, "Couldn't open checkout.", { code: "unavailable" });
  }
}
