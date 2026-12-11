import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { isOwnerDevice } from "@/lib/owner-passkey";
import { claimRate } from "@/lib/rate";
import { appSettings } from "@/lib/settings";
import { adminClient } from "@/lib/supabase/admin";
import { clientIpHash } from "@/lib/viewer";
import { isOwnerEmail } from "@/lib/owner";
import { cookies } from "next/headers";

/** This browser was signed in as the owner in the last 30 days (its visitor cookie shows up in the owner's visits):
 *  phones change IP address all the time, so the network alone missed the owner's own phone. */
async function ownerBrowser() {
  const vid = (await cookies()).get("unspool_vid")?.value;
  if (!vid) return false;
  const since = new Date(Date.now() - 30 * 86400e3).toISOString();
  const { data } = await adminClient().from("visits").select("email").eq("visitor_id", vid).not("email", "is", null).gte("started_at", since).limit(50);
  return (data ?? []).some((r) => isOwnerEmail(r.email as string));
}

export const dynamic = "force-dynamic";

/**
 * Owner-only test sign-up: typing "1a" as the email and the password on Create account makes a throwaway account
 * (no email sent, already confirmed) and signs into it, so the owner can walk the new-user flow without a real
 * address. Only from the owner's own device (its passkey cookie), a browser the owner signed into in the last 30 days, or a
 * network the owner signed in on in the last week: anyone else gets the same 404 as a missing route. The accounts are named owner-test-*@unspool.cc and
 * flagged test_account, so they're easy to find and delete.
 */
export async function POST() {
  if (!supabaseConfigured) return notConfigured();
  const ipHash = await clientIpHash();
  const owner = (await isOwnerDevice()) || (ipHash !== "" && (await appSettings()).ownerNetworks.includes(ipHash)) || (await ownerBrowser());
  if (!owner) return error(404, "Not found");
  if ((await claimRate(`test-account:${ipHash}`, 20, 3600)) !== true) return error(429, "Too many test accounts this hour.");
  const tag = crypto.randomUUID().replace(/-/g, "").slice(0, 10);
  const email = `owner-test-${tag}@unspool.cc`;
  const password = `${crypto.randomUUID()}Aa1!`;
  const { error: createErr } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { test_account: true, accepted_terms_at: new Date().toISOString() },
  });
  if (createErr) return error(500, "Couldn't make a test account.");
  return json({ email, password });
}
