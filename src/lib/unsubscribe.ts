import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
// The link is built on the host the site is served from, never the bare domain: mail apps' one-click unsubscribe
// POSTs straight to it, and the bare domain answers that POST with a redirect, which RFC 8058 forbids.
import { canonicalSiteUrl as siteUrl } from "./config";
import { adminClient } from "./supabase/admin";

// Working unsubscribe for owner broadcasts: a signed link per address (and the one-click header mail apps use).
// The old footer said "reply unsubscribe" to an address with no inbox, so nobody could actually stop the emails.

// Signed with a server secret only. No secret configured means no valid links (fail closed): never a built-in
// default, which anyone reading this public code could use to sign an unsubscribe for any address.
const key = () => {
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.JOB_SECRET;
  return base ? createHmac("sha256", base).update("unspool:unsubscribe").digest() : null;
};
const b64 = (s: string) => Buffer.from(s.toLowerCase().trim()).toString("base64url");
const sign = (email: string) => {
  const k = key();
  return k ? createHmac("sha256", k).update(`unsub:${email.toLowerCase().trim()}`).digest("base64url").slice(0, 32) : null;
};

export function unsubscribeUrl(email: string) {
  const t = sign(email);
  if (!t) console.error("[unsubscribe] no signing secret configured: the link in this email won't work");
  return `${siteUrl()}/api/unsubscribe?e=${b64(email)}&t=${t ?? ""}`;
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
  const signed = sign(email);
  if (!signed) return null;
  const want = Buffer.from(signed), got = Buffer.from(t);
  return want.length === got.length && timingSafeEqual(want, got) ? email : null;
}

export async function unsubscribe(email: string) {
  const db = adminClient();
  await db.from("email_unsubscribes").upsert({ email: email.toLowerCase().trim() }, { onConflict: "email", ignoreDuplicates: true });
  // Also untick "updates" on the account, so the setting reads the same everywhere.
  // ilike only for case: "%", "_" and "*" are legal in an address but are wildcards in a like pattern, where they could
  // match (and untick) someone else's account. Such an address is matched exactly instead.
  const addr = email.trim();
  const q = db.from("profiles").select("id");
  const { data: p } = await (/[%_*\\]/.test(addr) ? q.eq("email", addr.toLowerCase()) : q.ilike("email", addr)).maybeSingle<{ id: string }>();
  if (p) {
    const { data: u } = await db.auth.admin.getUserById(p.id);
    if (u?.user) await db.auth.admin.updateUserById(p.id, { user_metadata: { ...(u.user.user_metadata ?? {}), marketing_opt_in: false } });
  }
}

export async function unsubscribedSet(): Promise<Set<string>> {
  const { data } = await adminClient().from("email_unsubscribes").select("email").limit(100_000);
  return new Set((data ?? []).map((r) => (r.email as string).toLowerCase()));
}
