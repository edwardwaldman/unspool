import { claimRate } from "./rate";
import { adminClient } from "./supabase/admin";

export type UsageKind = "upload" | "retry" | "team_join";
/** What the 24h limit counts by: this user, this user or this IP (first_user_or_ip: and only if the user has never uploaded), or this document. */
export type UsageScope = "user" | "user_or_ip" | "first_user_or_ip" | "document";

/**
 * Atomically record one use if under the rolling 24h limit (public.claim_usage, see migrations).
 * Returns true when allowed and recorded, false when over the limit, null when the check itself
 * failed - callers must treat null as "deny" so a database hiccup never lifts the limit.
 */
export async function claimUsage(opts: {
  kind: UsageKind;
  scope: UsageScope;
  limit: number;
  userId?: string | null;
  ipHash?: string | null;
  documentId?: string | null;
}): Promise<boolean | null> {
  const { data, error } = await adminClient().rpc("claim_usage", {
    p_kind: opts.kind,
    p_scope: opts.scope,
    p_limit: opts.limit,
    p_user_id: opts.userId ?? null,
    p_ip_hash: opts.ipHash ?? null,
    p_document_id: opts.documentId ?? null,
  });
  if (error || typeof data !== "boolean") {
    console.error("[usage] claim_usage failed", error);
    return null;
  }
  return data;
}

/**
 * Give back the upload THIS document used when its file couldn't be read (nothing was made from it), so a blurry photo
 * doesn't burn a free account's one document. Once per document, and at most 3 a day per account, counted in the
 * rate ledger (which deleting documents doesn't shrink).
 *
 * It used to delete the account's NEWEST upload row, whichever document that was, every time a document failed: a
 * free account could retry one unreadable file over and over and wipe its whole upload history (and get its free
 * document back each time). The cap also counted failed documents, which the account can delete.
 */
export async function refundUnreadableUpload(documentId: string, userId: string | null) {
  if (!userId) return;
  const db = adminClient();
  const { data: first } = await db.from("documents").update({ upload_refunded: true }).eq("id", documentId).eq("upload_refunded", false).select("id").maybeSingle();
  if (!first) return;
  if ((await claimRate(`refund:${userId}`, 3, 86400)) !== true) return;
  await db.from("usage_events").delete().eq("kind", "upload").eq("document_id", documentId).eq("user_id", userId);
}

/** Whether this account has ever uploaded a document (free accounts get one). */
export async function freeDocumentUsed(userId: string) {
  const { count } = await adminClient().from("usage_events").select("id", { count: "exact", head: true }).eq("kind", "upload").eq("user_id", userId);
  return (count ?? 0) > 0;
}

/**
 * A signed-out preview document was just attached to this account: move ONE upload from the network's anonymous
 * tally to the account, so it counts as the account's one free document. Moving every anonymous upload on the
 * network took other people's previews too (school wifi), and with three on it the new account's first queued
 * upload was refused ("You've queued today's uploads") straight after "make one free account to keep going".
 */
export async function attachAnonymousUpload(userId: string, ipHash: string | null) {
  if (!ipHash) return;
  const db = adminClient();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data } = await db
    .from("usage_events")
    .select("id")
    .eq("kind", "upload")
    .is("user_id", null)
    .eq("ip_hash", ipHash)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1);
  if (data?.[0]) await db.from("usage_events").update({ user_id: userId }).eq("id", data[0].id).is("user_id", null);
}
