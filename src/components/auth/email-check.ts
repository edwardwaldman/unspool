/** Shown when the address is a temporary (disposable) one. Matches the server's wording (src/lib/blocked-email.ts). */
export const TEMP_EMAIL_REFUSED = "Temporary email addresses can't be used. Use your everyday email instead.";

/**
 * Ask the server whether this address can be used for an account (not a temporary inbox, and able to receive mail).
 * The reason it can't, or null. Also null when the check can't be reached: the database refuses temp-mail domains on
 * its own, so a dropped check never lets one through, it only loses the clear message.
 */
export async function emailRefusal(email: string): Promise<string | null> {
  return (await checkEmail(email)).refusal;
}

/**
 * The same check, also saying whether the server answered. Changing an existing account's email fails closed on it: an
 * unanswered check stops the change with a try-again instead of relying on the database alone.
 */
export async function checkEmail(email: string): Promise<{ refusal: string | null; reached: boolean }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch("/api/auth/email-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
      signal: ctrl.signal,
    });
    if (!res.ok) return { refusal: null, reached: false };
    const body = (await res.json()) as { ok?: boolean; error?: string };
    return { refusal: body.ok === false && body.error ? body.error : null, reached: true };
  } catch {
    return { refusal: null, reached: false };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Supabase hides the database's own refusal of a temp-mail address behind a generic error ("Database error saving new
 * user", "...updating user", or "Error confirming user" when a code is entered), so the browser can't tell a refused
 * temporary address from any other failure. The message says something true either way. A plain "temporary email
 * address" sentence (an older API version passes it through) still gets the clear message.
 */
export const REFUSED_OR_FAILED = "We couldn't use that email. If it's a temporary inbox, use your everyday email; otherwise try again in a moment.";

export function refusedByDatabase(message: string): string | null {
  if (/temporary email address/i.test(message)) return TEMP_EMAIL_REFUSED;
  if (/database error (saving new user|updating user)|error confirming user/i.test(message)) return REFUSED_OR_FAILED;
  return null;
}
