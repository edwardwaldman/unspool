import "server-only";
import { headers } from "next/headers";
import { TERMS_VERSION } from "./legal";
import { adminClient } from "./supabase/admin";
import { clientIpHash } from "./viewer";

/** How an account agreed: the sign-up form, Google sign-up (the notice by its button), or the updated-terms prompt. */
export type TermsMethod = "prompt" | "signup" | "signup-google";

/** Record that this account agreed to the current terms, with when, how and from where (the evidence if it's ever disputed). */
export async function recordTermsAcceptance(userId: string, method: TermsMethod) {
  const db = adminClient();
  const ua = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  const at = new Date().toISOString();
  await db.from("terms_acceptances").insert({ user_id: userId, version: TERMS_VERSION, method, ip_hash: await clientIpHash(), user_agent: ua, accepted_at: at });
  await db.from("profiles").update({ terms_version: TERMS_VERSION, terms_accepted_at: at }).eq("id", userId);
}
