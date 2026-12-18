import type { EmailOtpType } from "@supabase/supabase-js";
import { attachAnonymousUpload } from "@/lib/usage";
import { clientIpHash } from "@/lib/viewer";
import { after, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readAnonToken } from "@/lib/anon-token";
import { ANON_COOKIE, NEXT_COOKIE, safeNextPath } from "@/lib/config";
import { LINK_PENDING_COOKIE } from "@/lib/link-pending";
import { TERMS_COOKIE, TERMS_VERSION } from "@/lib/legal";
import { recordSignupTerms, recordTermsAcceptance } from "@/lib/terms-record";
import { attributeReferral } from "@/lib/referral";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendWelcome } from "@/lib/welcome-email";

export const dynamic = "force-dynamic";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * OAuth / email-link landing: create the session, then attach this browser's anonymous spools to the account.
 * Handles PKCE (`code`) and email templates that link with `token_hash` + `type` (confirm signup, recovery, magic link).
 *
 * A `token_hash` link signs in whoever holds it, so a page anywhere could send a visitor through the attacker's own
 * link: they'd be logged into the attacker's account (and their anonymous uploads moved into it). It's only used
 * straight away in the browser that asked for an email (the unspool_link cookie); anywhere else the person first sees
 * /auth/confirm and presses Continue, which POSTs back here from this site. PKCE codes are tied to the browser that
 * started the sign-in already.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const jar = await cookies();
  // ?next= is lost when Supabase falls back to the homepage (see proxy.ts), so the cookie set before sign-in backs it up.
  const saved = jar.get(NEXT_COOKIE)?.value;
  const next = safeNextPath(url.searchParams.get("next") ?? (saved ? decodeURIComponent(saved) : null));
  if (url.searchParams.get("error")) return fail(url, "auth", next);
  if (!code && !(tokenHash && type)) return fail(url, "missing_code", next);

  if (!code && !jar.get(LINK_PENDING_COOKIE)) {
    const confirm = new URL("/auth/confirm", url.origin);
    confirm.searchParams.set("token_hash", tokenHash!);
    confirm.searchParams.set("type", type!);
    confirm.searchParams.set("next", next);
    return NextResponse.redirect(confirm);
  }
  return signIn(url, { code, tokenHash, type }, next, true);
}

/** /auth/confirm's Continue button: the link opened in a browser that didn't ask for it, and the person chose to go on. */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const form = await req.formData().catch(() => null);
  const tokenHash = String(form?.get("token_hash") ?? "");
  const type = String(form?.get("type") ?? "") as EmailOtpType;
  const next = safeNextPath(String(form?.get("next") ?? "") || null);
  if (!tokenHash || !OTP_TYPES.includes(type)) return fail(url, "missing_code", next);
  // No anonymous uploads move over on this path: this browser didn't start the sign-in.
  return signIn(url, { code: null, tokenHash, type }, next, false);
}

function fail(url: URL, reason: string, next: string) {
  return NextResponse.redirect(new URL(`/login?error=${reason}&next=${encodeURIComponent(next)}`, url.origin), 303);
}

async function signIn(url: URL, p: { code: string | null; tokenHash: string | null; type: EmailOtpType | null }, next: string, claimAnon: boolean) {
  const jar = await cookies();
  const supabase = await createClient();
  const { data, error } = p.code
    ? await supabase.auth.exchangeCodeForSession(p.code)
    : await supabase.auth.verifyOtp({ token_hash: p.tokenHash!, type: p.type! });
  // The first of an email change's two links (old address and new) is accepted without a session, and Supabase's
  // client then hands back its "accepted" message as the user: say the other link is still due, and touch nothing.
  if (!error && !data.session && p.type === "email_change") return NextResponse.redirect(new URL("/auth/confirm?confirmed=one", url.origin), 303);
  if (error || !data.user?.id) return fail(url, "auth", next);

  const anon = await readAnonToken(jar.get(ANON_COOKIE)?.value);
  const userId = data.user.id;
  // An Apple or Google sign-up agreed through the notice under those buttons (the cookie they set), not our form: record
  // it for an account created just now. An email sign-up agreed on our form: record that from its account metadata.
  const createdMs = Date.parse(data.user.created_at ?? "");
  if (p.code && jar.get(TERMS_COOKIE)?.value === TERMS_VERSION && Date.now() - createdMs < 30 * 60_000) {
    const method = data.user.app_metadata?.provider === "apple" ? "signup-apple" : "signup-google";
    await recordTermsAcceptance(userId, method).catch((err) => console.error("[auth] recording terms failed", err));
  } else {
    await recordSignupTerms(data.user).catch((err) => console.error("[auth] recording terms failed", err));
  }
  // Google and email-link sign-ups don't pass through the sign-up window's claim step: welcome a new account here.
  after(() => sendWelcome(userId).catch((err) => console.error("[auth] welcome email failed", err)));
  // A new account from someone's invite link (this browser opened it first): recorded; the reward waits for a reel.
  if (claimAnon) await attributeReferral(userId);
  if (anon && claimAnon) {
    await adminClient()
      .from("documents")
      .update({ user_id: userId, anon_token: null })
      .is("user_id", null)
      .eq("anon_token", anon)
      .select("id")
      .then(async ({ data: claimed }) => {
        if (claimed?.length) await attachAnonymousUpload(userId, await clientIpHash());
      });
  }
  // An email change ends here (its last link), and Stripe kept the old address: checkout showed it, locked, and receipts
  // went there. Brought up to date once the redirect is sent, for an account that has a Stripe customer.
  after(() => import("@/lib/stripe").then((m) => m.syncCustomerEmail(userId)).catch((err) => console.error("[auth] stripe email sync failed", err)));
  const res = NextResponse.redirect(new URL(next, url.origin), 303);
  res.cookies.delete(NEXT_COOKIE);
  res.cookies.delete(LINK_PENDING_COOKIE);
  res.cookies.delete(TERMS_COOKIE);
  // A fresh anonymous identity from here on: the old one belonged to this browser before it signed in.
  if (claimAnon) res.cookies.delete(ANON_COOKIE);
  return res;
}
