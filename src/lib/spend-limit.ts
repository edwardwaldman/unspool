import type { Middleware } from "@anthropic-ai/sdk";

// Anthropic's two spend-limit errors (platform.claude.com/docs/en/api/rate-limits, "Spend limits", and /api/errors,
// "Error codes", both read 18 Dec 2026). Each means the AI account takes no more requests until the owner acts or the
// date it names comes, so trying again (the SDK's own retries, a reel sent back to the queue) only adds requests and
// waiting:
// - "tier_cap": the usage tier's monthly spend cap. HTTP 429 rate_limit_error, the same type as a rate limit, but with
//   error.details.error_code "enforced_spend_limit_reached" and no retry-after header; refused until 00:00 UTC on the
//   1st, or until the organization moves to a higher tier.
// - "own_limit": a spend limit set in the Console, for the organization or a workspace. HTTP 400
//   invalid_request_error whose message starts "You have reached your specified API usage limits" (or "...specified
//   workspace API usage limits") and says when access resumes; raising or removing the limit restores it sooner.
// An ordinary 429 (requests or tokens per minute, a ramp limit), a 529 overloaded and a 5xx are not spend limits: the
// SDK and the pipeline go on retrying those as before.
//
// Plain functions with no app imports, so a node test can load them (scripts/spend-limit-test.mts).

export type SpendLimit = "tier_cap" | "own_limit";

const TIER_CAP_CODE = "enforced_spend_limit_reached";
const OWN_LIMIT = /you have reached your specified (?:workspace )?api usage limits/i;

/** Which spend limit an Anthropic error answer is, from its HTTP status and parsed body; null for any other answer. */
export function spendLimitOf(status: number | undefined, body: unknown): SpendLimit | null {
  const inner = (body as { error?: { message?: unknown; details?: { error_code?: unknown } | null } | null } | null)?.error;
  if (!inner || typeof inner !== "object") return null;
  if (status === 429 && inner.details?.error_code === TIER_CAP_CODE) return "tier_cap";
  if (status === 400 && typeof inner.message === "string" && OWN_LIMIT.test(inner.message)) return "own_limit";
  return null;
}

/**
 * The same for a thrown error: the SDK's APIError carries the HTTP status in `status` and the parsed answer in
 * `error`. Anything without both (a network failure, a parser's error quoting the document) is never a spend limit.
 */
export function spendLimitError(err: unknown): SpendLimit | null {
  if (!err || typeof err !== "object") return null;
  const e = err as { status?: unknown; error?: unknown };
  return typeof e.status === "number" ? spendLimitOf(e.status, e.error) : null;
}

/**
 * The same, read back from a saved error_detail ("Error 429: 429 {...}", as the pipeline saves an API error). Only a
 * detail that opens with an HTTP status of 400 or 429 can be one, so a document quoting the message never matches.
 */
export function spendLimitInDetail(detail: string): SpendLimit | null {
  const status = /^[A-Za-z]+ (400|429): /.exec(detail)?.[1];
  if (status === "429" && detail.toLowerCase().includes(TIER_CAP_CODE)) return "tier_cap";
  if (status === "400" && OWN_LIMIT.test(detail)) return "own_limit";
  return null;
}

/**
 * SDK middleware: a spend-limit answer goes back to the SDK marked `x-should-retry: false`, which the SDK obeys, so it
 * is not sent again (the SDK retries every 429 otherwise, maxRetries times, 0.5-8 s apart, and each one fails the same
 * way). Every other answer is handed on as it came, and only a 400 or a 429 is read (a copy of it; the SDK reads the
 * original).
 */
export const noRetryOnSpendLimit: Middleware = async (request, next) => {
  const res = await next(request);
  if ((res.status !== 400 && res.status !== 429) || res.headers.get("x-should-retry") === "false") return res;
  let body: unknown = null;
  try {
    body = JSON.parse(await res.clone().text());
  } catch {
    return res;
  }
  if (!spendLimitOf(res.status, body)) return res;
  const headers = new Headers(res.headers);
  headers.set("x-should-retry", "false");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
};

/** What the person sees on a document that stopped at a spend limit (Retry plans it again, once it can). */
export const SPEND_LIMIT_DOCUMENT_ERROR = "Unspool can't make new reels right now (a limit on our side, not your document). Tap retry later.";
/** What the person sees on a reel that stopped at a spend limit: failed for good, its credit given back. */
export const SPEND_LIMIT_REEL_ERROR = "Unspool couldn't make this reel (a limit on our side, not your document). Its credit was given back.";

const SPEND_LIMITS_PAGE = "https://platform.claude.com/spending/spend-limits";
const RATE_LIMITS_PAGE = "https://platform.claude.com/spending/rate-limits";

/** The owner alert's headline for both spend limits (and the owner panel's lead-in). */
export const SPEND_LIMIT_TITLE = "AI balance or spend limit reached";

/**
 * The owner's alert for a spend limit: what happened and what to do, paragraphs split by a blank line. (The owner
 * panel's live check only lists models, which a spend limit doesn't stop, so it can't show the fix: a test upload can.)
 */
export function spendLimitAlert(kind: SpendLimit): string {
  return kind === "tier_cap"
    ? `${SPEND_LIMIT_TITLE}: the Anthropic account has used its usage tier's monthly spend cap, so every request to Claude is refused until 00:00 UTC on the 1st. Retrying won't help. To make reels again sooner, ask for a higher tier with Request tier increase on the Rate limits page, then make a test upload to check reels come out again.\n\nRate limits: ${RATE_LIMITS_PAGE}`
    : `${SPEND_LIMIT_TITLE}: a spend limit set on the Anthropic account (for the organization or its workspace) has been reached, so every request to Claude is refused until the date in the error. Retrying won't help. Raise or remove the limit on the Spend limits page, then make a test upload to check reels come out again.\n\nSpend limits: ${SPEND_LIMITS_PAGE}`;
}

/** The same in a line, for the text alert and the owner panel. */
export function spendLimitShort(kind: SpendLimit): string {
  return kind === "tier_cap"
    ? `${SPEND_LIMIT_TITLE}: Anthropic's monthly tier cap is used up (back at 00:00 UTC on the 1st). Request a higher tier on the Rate limits page.`
    : `${SPEND_LIMIT_TITLE}: a spend limit set in the Anthropic Console was hit. Raise it on the Spend limits page.`;
}
