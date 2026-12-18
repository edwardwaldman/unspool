// Builds the Supabase Auth email templates (sign-up code, sign-in link, password reset, email change) from the same
// layout as every other Unspool email, into brand/email/*.html. Paste each into Supabase → Authentication → Email
// Templates (docs/supabase-email-templates.md says where).
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/auth-email-templates.mts
//
// The buttons link straight to this site with the link's own token ({{ .TokenHash }}), not to {{ .ConfirmationURL }}.
// That one ends in a sign-in that only works in the browser that asked for the email, so a reset asked for inside
// Instagram's or Facebook's browser failed when opened from Mail. /auth/confirm asks "Continue?" first and then signs
// whichever browser opened it in.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { letter, type Letter } from "../src/lib/email-layout";

const FOOTER = "You're getting this because someone used this address on unspool.cc. Account emails only, never marketing.";
/** A button that signs in the browser it's opened in, after /auth/confirm's "Continue?" (see the note at the top). */
const confirmLink = (type: "magiclink" | "recovery" | "email_change", next?: string) =>
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=${type}${next ? `&next=${encodeURIComponent(next)}` : ""}`;

export const TEMPLATES: Record<string, Letter> = {
  "confirm-signup": {
    subject: "Your Unspool code: {{ .Token }}",
    preview: "Enter it in the Unspool window to finish signing up.",
    hero: "welcome",
    heroAlt: "Your document, turned into reels",
    headline: "Your sign-up code",
    body: ["Enter this code in the Unspool window to confirm your email and start turning your document into reels."],
    // The code, not a link: the sign-up window is holding the visitor's file, and a link would open a new tab.
    code: "{{ .Token }}",
    after: ["The code expires in 1 hour. If you didn't try to sign up for Unspool with {{ .Email }}, you can ignore this email."],
    footer: FOOTER,
  },
  "magic-link": {
    // Sent by the sign-in window's "Email me a code": the code is typed in that window (an app's browser can't open a
    // link from Mail in itself); the button is for opening Unspool from this email instead.
    subject: "Your Unspool sign-in code: {{ .Token }}",
    preview: "Enter it in the Unspool window to sign in. It works once, for 1 hour.",
    hero: "brand",
    heroAlt: "Unspool",
    headline: "Your sign-in code",
    body: ["Enter this code in the Unspool window to sign in, or tap the button below."],
    code: "{{ .Token }}",
    button: { label: "Sign in", url: confirmLink("magiclink") },
    after: ["The code and the button work once and expire in 1 hour. If you didn't ask to sign in with {{ .Email }}, you can ignore this email."],
    footer: FOOTER,
  },
  "reset-password": {
    subject: "Reset your Unspool password",
    preview: "Tap to pick a new password. The link works once, for 1 hour.",
    hero: "reset",
    heroAlt: "Pick a new password",
    headline: "Reset your password",
    body: ["Someone (we hope you) asked to reset the password for {{ .Email }}. Tap the button to pick a new one."],
    button: { label: "Pick a new password", url: confirmLink("recovery", "/reset") },
    after: ["The link works once and expires in 1 hour. If you didn't ask for this, ignore this email: your password stays the same."],
    footer: FOOTER,
  },
  "change-email": {
    subject: "Confirm your new Unspool email address",
    preview: "Tap to confirm the change.",
    hero: "email-change",
    heroAlt: "New email address",
    headline: "Confirm your new email",
    body: ["Tap the button to change your Unspool account's email from {{ .Email }} to {{ .NewEmail }}."],
    button: { label: "Confirm the change", url: confirmLink("email_change") },
    after: ["If you didn't ask for this, ignore this email and nothing changes."],
    footer: FOOTER,
  },
};

// Writes the files only when run itself: scripts/email-previews.mts imports TEMPLATES.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.resolve(import.meta.dirname, "../brand/email");
  for (const [name, t] of Object.entries(TEMPLATES)) {
    const { html, subject } = letter(t);
    // Supabase reads {{ ... }} as template actions: only its own variables may appear that way.
    const stray = html.match(/\{\{(?! \.(Token|TokenHash|SiteURL|Email|NewEmail) \}\})/);
    if (stray) throw new Error(`${name}: stray "{{" in the template`);
    fs.writeFileSync(path.join(out, `${name}.html`), html + "\n");
    console.log(`${name}.html  subject: ${subject}`);
  }
}
