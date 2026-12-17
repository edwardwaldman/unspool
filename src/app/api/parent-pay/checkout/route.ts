import { NextResponse } from "next/server";
import { siteUrl, supabaseConfigured } from "@/lib/config";
import { startParentCheckout } from "@/lib/parent-pay";
import { isParentCode } from "@/lib/parent-pay-shared";
import { clientIpHash } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * The button on /pay/<code> (a plain form, so it works without JavaScript): straight on to Stripe Checkout for the
 * student's account, or back to the page with the reason it couldn't open.
 */
export async function POST(req: Request) {
  const origin = siteUrl(new URL(req.url).origin);
  const form = await req.formData().catch(() => null);
  const raw = form?.get("code");
  const code = isParentCode(raw) ? raw : null;
  const back = (why: string) => NextResponse.redirect(`${origin}/pay/${code ?? "-"}?e=${why}`, 303);
  if (!code) return back("invalid");
  if (!supabaseConfigured) return back("off");
  try {
    const r = await startParentCheckout(code, origin, await clientIpHash());
    if ("url" in r) return NextResponse.redirect(r.url, 303);
    return back(r.fail);
  } catch (err) {
    const e = err as { type?: string; code?: string; message?: string };
    console.error("[parent-pay] checkout failed", e?.type, e?.code, e?.message);
    return back("unavailable");
  }
}
