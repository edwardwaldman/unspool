import { cookies } from "next/headers";
import { supabaseConfigured } from "@/lib/config";
import { json } from "@/lib/http";
import { claimRate } from "@/lib/rate";
import { referralsOpen, referrerOf } from "@/lib/referral";
import { INVITE_COOKIE, INVITE_MAX_AGE_S, inviteCookieValue, readInviteCookie, REFERRAL_CODE } from "@/lib/referral-code";
import { clientIpHash, getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/**
 * The invite page (/i/<code>) opened in a browser: keep the code and the time in a signed cookie for 30 days, so an
 * account made here afterwards is recorded as invited (lib/referral.ts attributeReferral). First touch: a browser
 * already holding a valid invite keeps it. Nothing for a signed-in visitor (not a new account), an unknown code, or
 * while referrals (the master switch or the referrals A/B test) are off. Always 200, so the page carries on to the
 * start either way.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  if (!supabaseConfigured || !REFERRAL_CODE.test(code)) return json({ ok: false });
  const { open, settings } = await referralsOpen();
  if (!open) return json({ ok: false });
  // Codes can't be guessed, and a script trying them is held to a few dozen an hour per network.
  if ((await claimRate(`refopen:${await clientIpHash()}`, 30, 3600)) !== true) return json({ ok: false });
  if ((await getViewer()).userId) return json({ ok: false, signedIn: true });
  if (!(await referrerOf(code))) return json({ ok: false });
  const jar = await cookies();
  const value = (await readInviteCookie(jar.get(INVITE_COOKIE)?.value)) ? null : await inviteCookieValue(code, Date.now());
  if (value) {
    jar.set(INVITE_COOKIE, value, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: INVITE_MAX_AGE_S,
    });
  }
  return json({ ok: true, reward: settings.reward });
}
