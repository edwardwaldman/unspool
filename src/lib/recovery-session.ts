/**
 * Whether this session came from a password-reset link, so /reset may set a new password without the current one.
 * /reset used to offer its form to any signed-in session. Now a session qualifies when it signed in from a reset link
 * (Supabase marks that sign-in "recovery") or signed in after a reset email went out (its link is how it signed in),
 * within RESET_WINDOW_S. Any other session changes its password in Manage account, which asks for the current one.
 *
 * Plain data in, so it can be tested: the session's `amr` claim (sign-in methods and times, in seconds), the account's
 * `recovery_sent_at` (when the last reset email was sent) and the time now, in seconds.
 */
export const RESET_WINDOW_S = 2 * 3600; // the link lasts an hour; then time to type a new password
const CLOCK_SLACK_S = 10 * 60; // the database's and the server's clocks

type AmrEntry = { method?: unknown; timestamp?: unknown } | string;

export function fromResetLink(amr: readonly AmrEntry[] | null | undefined, recoverySentAt: string | null | undefined, nowS: number): boolean {
  const signIns = (Array.isArray(amr) ? amr : []).flatMap((a) =>
    a && typeof a === "object" && Number.isFinite(Number(a.timestamp)) && Number(a.timestamp) > 0 ? [{ method: String(a.method ?? ""), at: Number(a.timestamp) }] : [],
  );
  if (!signIns.length) return false;
  const recent = (at: number) => at <= nowS + CLOCK_SLACK_S && nowS - at <= RESET_WINDOW_S;
  if (signIns.some((s) => s.method === "recovery" && recent(s.at))) return true;
  const sent = recoverySentAt ? Date.parse(recoverySentAt) / 1000 : NaN;
  if (!Number.isFinite(sent) || !recent(sent)) return false;
  // Signed in after the reset email went out. A session from before it (the computer left signed in) doesn't count,
  // even if that email was asked for from this very browser.
  return Math.max(...signIns.map((s) => s.at)) >= sent - 60;
}
