import "server-only";
import { adminClient } from "./supabase/admin";

/**
 * Shared, atomic rate limit (public.claim_rate): one hit for `key` if fewer than `limit` happened in the last
 * `windowSeconds`. True when allowed, false when over, null when the check itself failed (callers decide: costly or
 * abusable endpoints treat null as "no").
 */
export async function claimRate(key: string, limit: number, windowSeconds: number): Promise<boolean | null> {
  try {
    const { data, error } = await adminClient().rpc("claim_rate", { p_key: key.slice(0, 200), p_limit: limit, p_window_seconds: windowSeconds });
    if (error || typeof data !== "boolean") {
      console.error("[rate] claim_rate failed", error);
      return null;
    }
    return data;
  } catch (err) {
    console.error("[rate] claim_rate threw", err);
    return null;
  }
}
