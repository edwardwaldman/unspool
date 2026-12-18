import "server-only";
import { classifyFailure, rejectedInput } from "./ai-status";
import { siteUrl } from "./config";
import { sendAlertText, textAlertsConfigured } from "./alert-text";
import { emailConfigured, letter, sendEmail } from "./email";
import { ownerEmails } from "./owner";
import { claimRate } from "./rate";
import { spendLimitAlert, spendLimitInDetail, spendLimitShort } from "./spend-limit";
import { adminClient } from "./supabase/admin";

// Email (and text, when set up: see alert-text.ts) the owner when uploads start failing in a row, so a broken key costs minutes, not days (on Nov 23-25 the
// Anthropic key was rejected for ~35 hours and 18 people's uploads failed before anyone noticed).
// No state to store: it fires when the newest finished upload makes the failure streak exactly 2, and again at 10
// if it's still broken. A success resets the streak. Test-mode (owner) uploads and uploads turned down for the person's
// own input (a topic too vague to research, a file that couldn't be read) neither add to it nor reset it.

const ALERT_AT = new Set([2, 10]);

/** The email itself (no address): also what the previews show (scripts/email-previews.mts). */
/** `limit`: which spend limit, when `reason` is "spend_limit" (spendLimitInDetail): each has its own fix. */
export function failureAlertLetter(streak: number, reason: ReturnType<typeof classifyFailure>, limit: ReturnType<typeof spendLimitInDetail> = null) {
  const what =
    reason === "bad_key"
      ? "The AI key is being rejected (invalid x-api-key). Make a new key, set it as ANTHROPIC_API_KEY in Vercel (Production) and redeploy.\n\nAPI keys: https://console.anthropic.com/settings/keys"
      : reason === "no_credit"
        ? "The AI account is out of credits. Add credits, then press Check again in the owner panel.\n\nBilling: https://console.anthropic.com/settings/billing"
        : limit
          ? spendLimitAlert(limit)
          : "Something else is failing while making reels. The owner panel's AI services card shows which service and why.";
  return letter({
    subject: `⚠️ Unspool: the last ${streak} uploads failed`,
    tone: "alert",
    hero: "alert",
    heroAlt: "Unspool needs a look",
    headline: `The last ${streak} uploads failed`,
    body: [`The last ${streak} uploads on Unspool failed in a row, so new users are getting no reels right now.`, ...what.split("\n\n")],
    button: { label: "Open the owner panel", url: `${siteUrl()}/owner` },
    footer: "Automatic alert from Unspool. Sent when 2 uploads in a row fail, and again at 10.",
  });
}

export async function alertOnFailureStreak(documentId: string) {
  const to = emailConfigured() ? ownerEmails() : [];
  if (!to.length && !textAlertsConfigured()) return;
  const db = adminClient();
  const { data } = await db
    .from("documents")
    .select("id,status,error,error_detail,test_mode,updated_at")
    .in("status", ["ready", "failed"])
    .order("updated_at", { ascending: false })
    .limit(15);
  const recent = (data ?? []).filter((d) => !d.test_mode && !rejectedInput(d.error, d.error_detail));
  if (recent[0]?.id !== documentId) return; // only the newest finished upload decides, so the alert goes once
  let streak = 0;
  while (streak < recent.length && recent[streak].status === "failed") streak++;
  if (!ALERT_AT.has(streak)) return;
  // The same failure can be checked twice at once (on 15 Dec the 2-in-a-row alert went out twice, 6 seconds apart):
  // the first check to claim this streak for this upload sends it, any other stays quiet. If the claim itself can't be
  // made, the alert still goes: a duplicate is better than a missed outage.
  if ((await claimRate(`failure-alert:${streak}:${recent[0].id}`, 1, 3600)) === false) return;

  // Only an error from an AI provider (saved as "<Name> <HTTP status>: ...") can say "key rejected" or "out of
  // credits": a parser's error can quote the uploaded file, so a document reading "invalid x-api-key" used to tell
  // the owner to throw away a working key.
  const detail = String(recent[0].error_detail ?? "");
  const reason = /^[A-Za-z]+ \d{3}: /.test(detail) ? classifyFailure(detail) : "other";
  // A spend limit says which one it is (the tier's monthly cap, or a limit set in the Console): each has its own fix.
  const limit = reason === "spend_limit" ? spendLimitInDetail(detail) : null;
  const mail = failureAlertLetter(streak, reason, limit);
  for (const addr of to) {
    const err = await sendEmail({ to: addr, ...mail });
    if (err) console.error("[failure-alert] send failed", err);
  }
  // The same alert as a text / phone notification (short: the fix is in the email and the owner panel).
  const short = reason === "bad_key" ? "AI key rejected: replace ANTHROPIC_API_KEY in Vercel and redeploy." : reason === "no_credit" ? "AI account out of credits: top up." : limit ? spendLimitShort(limit) : "Check the owner panel.";
  const errs = await sendAlertText(`Unspool: last ${streak} uploads failed`, `${short} ${siteUrl()}/owner`);
  if (errs.length) console.error("[failure-alert] text alert failed", errs);
}
