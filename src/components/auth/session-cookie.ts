/**
 * Whether this browser holds a Supabase session at all. @supabase/ssr keeps the session in cookies the page can read,
 * named sb-<project>-auth-token (split into sb-<project>-auth-token.0, .1, ... when it's long). With none of them the
 * visitor is signed out, so the auth library doesn't have to be downloaded and run just to say so.
 *
 * Only a false "no" would matter (a signed-in visitor treated as signed out), so anything that looks like a session
 * cookie counts, even an empty or broken one: the library then checks it as before. A PKCE verifier on its own
 * (sb-<project>-auth-token-code-verifier, left while a Google sign-in is under way) is not a session.
 */
export function hasSessionCookie(cookie: string): boolean {
  return /(?:^|;)\s*sb-[^=;\s]+-auth-token(?:\.\d+)?\s*=/.test(cookie);
}
