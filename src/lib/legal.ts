// The current Terms of Service / Privacy Policy version: the one a new account agrees to on the sign-up form (or with
// the notice under "Continue with Apple / Google"). Bump it to the new effective date whenever either changes materially.
export const TERMS_VERSION = "2026-12-10";
/** Set just before an Apple or Google sign-in (next to the notice that continuing means agreeing); the OAuth callback
 *  records a new account's agreement from it, since those sign-ups never pass through our own form. */
export const TERMS_COOKIE = "unspool_terms";
