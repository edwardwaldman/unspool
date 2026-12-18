import "server-only";
import { sendAlertText } from "./alert-text";
import type { Mail } from "./email-layout";
import { claimRate } from "./rate";
// Email through Resend's REST API, all in one layout (letter()). Account emails (sign-up codes, password resets) are
// sent by Supabase Auth from the templates in docs/supabase-email-templates.md, which share the look.

export { compose, letter, type Hero, type Letter, type Mail } from "./email-layout";

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY?.trim());
const from = () => process.env.EMAIL_FROM?.trim() || "Unspool <hello@unspool.cc>";
export const validEmail = (s: string) => s.length <= 254 && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]{2,}$/.test(s);

async function resend(path: string, body: unknown, timeoutMs = 10_000) {
  // Resend unreachable (DNS, a reset connection, TLS) or hanging comes back as an error message, never a throw, as in
  // sendTracked: the demo request and the failure alert send a phone alert after the email, and a throw here skipped it.
  let res: Response;
  try {
    res = await fetch(`https://api.resend.com${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  const out = (await res.json().catch(() => ({}))) as { message?: string; name?: string };
  if (res.ok) return null;
  const err = out.message ?? out.name ?? `Resend said ${res.status}`;
  // Only a refused send means mail is down: the sending-only key can't cancel a scheduled email, and that's not an outage.
  if (path === "/emails" || path === "/emails/batch") await alertIfSendingDown(res.status, err);
  return err;
}

// Resend refusing the sending domain or the API key stops every email at once, the owner's alert emails included. From
// late November to 11 Dec the app's key belonged to a Resend account where unspool.cc wasn't verified, so sends were
// refused ("domain is not verified": welcomes, reels-ready, trial notices, receipts, the owner's failure alert) and
// nobody was told. So that failure goes to the owner's phone (alert-text.ts), at most once an hour. Never throws: the
// caller still gets the original error.
const SENDING_DOWN = /domain is not verified|api key is invalid|missing_api_key/i;
async function alertIfSendingDown(status: number, err: string) {
  if (!(status === 401 || status === 403 || SENDING_DOWN.test(err))) return;
  try {
    if ((await claimRate("email-sending-down", 1, 3600)) === false) return;
    const errs = await sendAlertText("Unspool: emails are not sending", `Resend refused an email: ${err.slice(0, 200)} Check the domain at resend.com/domains and RESEND_API_KEY in Vercel.`);
    if (errs.length) console.error("[email] sending-down alert failed", errs);
  } catch (e) {
    console.error("[email] sending-down alert failed", e);
  }
}

const payload = (m: Mail) => ({
  from: from(),
  to: [m.to],
  subject: m.subject,
  text: m.text,
  html: m.html,
  // A real link (the old mailto went to an address with no inbox), with one-click support for mail apps.
  headers: m.unsubscribe ? { "List-Unsubscribe": `<${m.unsubscribe}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {},
});

/** One email. Returns an error message, or null when Resend accepted it. Never throws. */
export const sendEmail = (m: Mail) => resend("/emails", payload(m));

/**
 * One email, now or at a later time (Resend's scheduled sending), returning Resend's id for it so a scheduled one can
 * be cancelled. Never throws: { error } when Resend refused it or couldn't be reached.
 */
export async function sendTracked(m: Mail, at?: Date): Promise<{ id: string } | { error: string }> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, "content-type": "application/json" },
      body: JSON.stringify({ ...payload(m), ...(at ? { scheduled_at: at.toISOString() } : {}) }),
      signal: AbortSignal.timeout(10_000),
    });
    const out = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
    if (res.ok && out.id) return { id: out.id };
    const error = out.message ?? out.name ?? `Resend said ${res.status}`;
    if (!res.ok) await alertIfSendingDown(res.status, error);
    return { error };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

/** Cancel a scheduled email. Returns an error message, or null when it was cancelled. Never throws. */
export async function cancelScheduled(id: string): Promise<string | null> {
  if (!/^[\w-]{1,100}$/.test(id)) return "bad email id";
  try {
    return await resend(`/emails/${id}/cancel`, {});
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

/** Many emails, each addressed to one person, at most 100 per request. Returns how many were accepted and any errors. */
export async function sendBatch(mails: Mail[]) {
  let sent = 0;
  const errors: string[] = [];
  for (let i = 0; i < mails.length; i += 100) {
    const chunk = mails.slice(i, i + 100);
    // Longer than one email's wait: a batch that is only slow may still be sent, and a retry would send it twice.
    const err = await resend("/emails/batch", chunk.map(payload), 30_000);
    if (err) errors.push(err);
    else sent += chunk.length;
  }
  return { sent, errors };
}
