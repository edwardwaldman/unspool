import "server-only";
import { headers } from "next/headers";
import { TERMS_VERSION } from "./legal";
import { adminClient } from "./supabase/admin";
import { clientIpHash } from "./viewer";

/** How an account agreed: the sign-up form, or Google sign-up (the notice by its button). */
export type TermsMethod = "signup" | "signup-google" | "signup-apple";

/** Record that this account agreed to the current terms, with when, how and from where (the evidence if it's ever disputed). */
export async function recordTermsAcceptance(userId: string, method: TermsMethod) {
  const db = adminClient();
  const ua = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  const at = new Date().toISOString();
  await db.from("terms_acceptances").insert({ user_id: userId, version: TERMS_VERSION, method, ip_hash: await clientIpHash(), user_agent: ua, accepted_at: at });
  await db.from("profiles").update({ terms_version: TERMS_VERSION, terms_accepted_at: at }).eq("id", userId);
}

/**
 * An email sign-up ticked "I agree" on our form, which saved the terms version in the account's metadata: record that
 * agreement the first time the account signs in (the sign-up window's claim step, or the email-link callback).
 */
export async function recordSignupTerms(user: { id: string; user_metadata?: { terms_version?: unknown } | null }) {
  if (user.user_metadata?.terms_version !== TERMS_VERSION) return;
  const { data } = await adminClient().from("profiles").select("terms_version").eq("id", user.id).maybeSingle<{ terms_version: string | null }>();
  if (data?.terms_version === TERMS_VERSION) return;
  await recordTermsAcceptance(user.id, "signup");
}
