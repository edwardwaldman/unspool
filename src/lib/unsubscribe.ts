import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
// The link is built on the host the site is served from, never the bare domain: mail apps' one-click unsubscribe
// POSTs straight to it, and the bare domain answers that POST with a redirect, which RFC 8058 forbids.
import { canonicalSiteUrl as siteUrl } from "./config";
import { adminClient } from "./supabase/admin";

// Working unsubscribe for owner broadcasts: a signed link per address (and the one-click header mail apps use).
// The old footer said "reply unsubscribe" to an address with no inbox, so nobody could actually stop the emails.

const key = () => createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.JOB_SECRET || "unspool").update("unspool:unsubscribe").digest();
const b64 = (s: string) => Buffer.from(s.toLowerCase().trim()).toString("base64url");
const sign = (email: string) => createHmac("sha256", key()).update(`unsub:${email.toLowerCase().trim()}`).digest("base64url").slice(0, 32);

export function unsubscribeUrl(email: string) {
  return `${siteUrl()}/api/unsubscribe?e=${b64(email)}&t=${sign(email)}`;
}

/** The address a signed link is for, or null if the signature doesn't match. */
export function checkUnsubscribe(e: string | null, t: string | null): string | null {
  if (!e || !t) return null;
  let email: string;
  try {
    email = Buffer.from(e, "base64url").toString();
  } catch {
    return null;
  }
  const want = Buffer.from(sign(email)), got = Buffer.from(t);
  return want.length === got.length && timingSafeEqual(want, got) ? email : null;
}

export async function unsubscribe(email: string) {
  const db = adminClient();
  await db.from("email_unsubscribes").upsert({ email: email.toLowerCase().trim() }, { onConflict: "email", ignoreDuplicates: true });
  // Also untick "updates" on the account, so the setting reads the same everywhere.
  const { data: p } = await db.from("profiles").select("id").ilike("email", email.trim()).maybeSingle<{ id: string }>();
  if (p) {
    const { data: u } = await db.auth.admin.getUserById(p.id);
    if (u?.user) await db.auth.admin.updateUserById(p.id, { user_metadata: { ...(u.user.user_metadata ?? {}), marketing_opt_in: false } });
  }
}

export async function unsubscribedSet(): Promise<Set<string>> {
  const { data } = await adminClient().from("email_unsubscribes").select("email").limit(100_000);
  return new Set((data ?? []).map((r) => (r.email as string).toLowerCase()));
}
