import { cookies } from "next/headers";
import { after } from "next/server";
import { readAnonToken } from "@/lib/anon-token";
import { ANON_COOKIE, REF_COOKIE, supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { SHARE_SLUG } from "@/lib/shares";
import { adminClient } from "@/lib/supabase/admin";
import { attributeReferral } from "@/lib/referral";
import { createClient } from "@/lib/supabase/server";
import { recordSignupTerms } from "@/lib/terms-record";
import { attachAnonymousUpload } from "@/lib/usage";
import { clientIpHash, getViewer } from "@/lib/viewer";
import { sendWelcome } from "@/lib/welcome-email";

export const dynamic = "force-dynamic";

/** After a password sign-in/sign-up, attach this browser's anonymous spools to the account (and welcome a new one). */
export async function POST() {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.userId) return error(401, "Not signed in");
  const jar = await cookies();
  const anon = await readAnonToken(jar.get(ANON_COOKIE)?.value);
  if (anon) {
    const { data } = await adminClient().from("documents").update({ user_id: viewer.userId, anon_token: null }).is("user_id", null).eq("anon_token", anon).select("id");
    if (data?.length) await attachAnonymousUpload(viewer.userId, await clientIpHash());
    // The anonymous identity is used up: the next one (after sign-out, or someone else on this browser) starts fresh.
    jar.delete(ANON_COOKIE);
  }
  // Came in through someone's share link: record it once (first touch), for attribution later.
  const ref = jar.get(REF_COOKIE)?.value;
  if (ref && SHARE_SLUG.test(ref)) {
    await adminClient().from("profiles").update({ referred_by_share: ref }).eq("id", viewer.userId).is("referred_by_share", null);
  }
  // Opened someone's invite link (/i/<code>) before this account was made: record it. The reward waits for a reel.
  await attributeReferral(viewer.userId);
  // A new email sign-up ticked "I agree" on the form: keep the record of it (when, how, from where).
  const { data: auth } = await (await createClient()).auth.getUser();
  if (auth.user?.id === viewer.userId) await recordSignupTerms(auth.user).catch((err) => console.error("[claim] recording terms failed", err));
  // A brand-new account gets the welcome email (once; older accounts never do), after the response so sign-in isn't slowed.
  const userId = viewer.userId;
  after(() => sendWelcome(userId).catch((err) => console.error("[claim] welcome email failed", err)));
  return json({ ok: true });
}
