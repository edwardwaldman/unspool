import { adminClient } from "./supabase/admin";
import { checkContent } from "./claude";
import { ExtractionError } from "./extract";
import { pipelineFlags } from "./settings";
import { spendLimitError } from "./spend-limit";

/** Shown on the failed spool. It's an ExtractionError so the message reaches the user, but it is never refunded. */
export class ContentBlockedError extends ExtractionError {
  constructor(public category: string) {
    super("This can't be made into reels: it goes against Unspool's content rules. Upload study material instead.");
  }
}

/** Blocked uploads in this window count as strikes; this many and uploads stop for that account or network. */
export const STRIKE_DAYS = 30;
export const STRIKE_LIMIT = 3;

/**
 * Check what's about to be made into reels against the content rules, before it reaches research, the writer or
 * the voice service. Blocked: logged as a strike and thrown as a ContentBlockedError.
 */
export async function enforceContentRules(
  text: string,
  doc: { id: string; user_id: string | null; ip_hash: string | null },
  /** strike: false for text the user didn't write (web research notes): blocked, but never held against them. */
  opts: { strike?: boolean } = {},
) {
  let verdict: Awaited<ReturnType<typeof checkContent>> | null = null;
  const lowEffort = (await pipelineFlags()).content_check_low_effort;
  const check = lowEffort ? { lowEffort } : {};
  for (let i = 0; i < 3 && !verdict; i++) {
    verdict = await checkContent(text, check).catch((e) => {
      // The check keeps failing, or the AI account is at a spend limit (every try is refused the same way until the
      // owner acts, src/lib/spend-limit.ts): stop rather than send it on unchecked.
      if (i === 2 || spendLimitError(e)) throw e;
      return null;
    });
  }
  if (!verdict || verdict.allowed) return;
  console.warn("[moderation] blocked", doc.id, verdict.category);
  // A blank reply from the check is blocked but isn't a strike: it can be a hiccup, and three strikes pause uploads
  // for a month.
  if (verdict.category === "no answer" || opts.strike === false) throw new ContentBlockedError(verdict.category);
  await adminClient()
    .from("usage_events")
    .insert({ kind: "content_blocked", user_id: doc.user_id, ip_hash: doc.ip_hash, document_id: doc.id })
    .then(({ error }) => error && console.error("[moderation] strike not saved", error));
  throw new ContentBlockedError(verdict.category);
}

/** True when this account (or, signed out, this network) has hit the strike limit. */
export async function uploadsPaused(userId: string | null, ipHash: string | null) {
  if (!userId && !ipHash) return false;
  const since = new Date(Date.now() - STRIKE_DAYS * 24 * 3600e3).toISOString();
  let q = adminClient().from("usage_events").select("id", { count: "exact", head: true }).eq("kind", "content_blocked").gte("created_at", since);
  // Signed out: only signed-out strikes from this network (a signed-in account's strikes paused every visitor on
  // the same school wifi).
  q = userId ? q.eq("user_id", userId) : q.eq("ip_hash", ipHash!).is("user_id", null);
  const { count, error } = await q;
  // Fails closed: a failed count used to read as zero strikes, switching the pause off whenever the database struggled.
  if (error) return true;
  return (count ?? 0) >= STRIKE_LIMIT;
}
