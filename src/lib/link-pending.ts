// "This browser asked for an email link": set just before the app asks Supabase to email a sign-in, sign-up,
// password-reset or email-change link. /auth/callback signs a link in silently (and hands it this browser's
// anonymous uploads) only when the cookie is there. A link opened anywhere else gets a "Continue" page first, so
// another site can't send someone through the attacker's own sign-in link and log them into the attacker's account.

export const LINK_PENDING_COOKIE = "unspool_link";

export function markLinkRequested() {
  if (typeof document === "undefined") return;
  document.cookie = `${LINK_PENDING_COOKIE}=${Date.now()}; Max-Age=86400; Path=/; SameSite=Lax; Secure`;
}
