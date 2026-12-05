/** Shown when the address is a temporary (disposable) one. Matches the server's wording (src/lib/blocked-email.ts). */
export const TEMP_EMAIL_REFUSED = "Temporary email addresses can't be used. Use your everyday email instead.";

/**
 * Ask the server whether this address can be used for an account (not a temporary inbox, and able to receive mail).
 * The reason it can't, or null. Also null when the check can't be reached: the database refuses temp-mail domains on
 * its own, so a dropped check never lets one through, it only loses the clear message.
 */
export async function emailRefusal(email: string): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch("/api/auth/email-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { ok?: boolean; error?: string };
    return body.ok === false && body.error ? body.error : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The database's own refusal of a temp-mail address reaches the browser as its sentence ("Temporary email addresses
 * can't be used for an account."): shown as the same clear message as the check above. Supabase's generic "Database
 * error saving new user" / "...updating user" means something else failed: a neutral try-again, never "temporary".
 */
export function refusedByDatabase(message: string): string | null {
  if (/temporary email address/i.test(message)) return TEMP_EMAIL_REFUSED;
  if (/database error (saving new user|updating user)/i.test(message)) return "Something went wrong saving that. Try again in a moment.";
  return null;
}
