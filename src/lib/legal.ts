// The current Terms of Service / Privacy Policy version. Bump it (to the new effective date) whenever either changes
// materially: every signed-in account that agreed to an older version is asked to agree again before carrying on.
export const TERMS_VERSION = "2026-12-03";
/** Off until the new Terms and Privacy pages for TERMS_VERSION are live, so nobody is asked to agree to old text. */
export const TERMS_PROMPT_LIVE = true;
export const TERMS_EFFECTIVE = "December 3, 2026";
/** Set just before "Continue with Google" (next to the notice that continuing means agreeing); the OAuth callback
 *  records a new account's agreement from it, since a Google sign-up never passes through our own form. */
export const TERMS_COOKIE = "unspool_terms";

/** What changed, in plain words, for the "We've updated our Terms" prompt. */
export const TERMS_CHANGES = [
  "Subscriptions: how renewals, plan changes and cancellations work, and that payments aren't refunded.",
  "Disputes: if you live in the US, most disagreements go to individual arbitration instead of court or class actions, unless you opt out within 30 days.",
  "AI reels can contain mistakes: check anything important before relying on it.",
  "Privacy: exactly what we collect, why, who processes it, how long we keep it and how to delete it.",
];
