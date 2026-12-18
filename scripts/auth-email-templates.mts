// Builds the Supabase Auth email templates (sign-up code, sign-in link, password reset, email change) from the same
// layout as every other Unspool email, into brand/email/*.html. Paste each into Supabase → Authentication → Email
// Templates (docs/supabase-email-templates.md says where).
//   npx tsx scripts/auth-email-templates.mts
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { letter, type Letter } from "../src/lib/email-layout";

const FOOTER = "You're getting this because someone used this address on unspool.cc. Account emails only, never marketing.";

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
    subject: "Your Unspool sign-in link",
    preview: "Tap to sign in. The link works once, for 1 hour.",
    hero: "brand",
    heroAlt: "Unspool",
    headline: "Sign in to Unspool",
    body: ["Tap the button to sign in to Unspool. The link works once and expires in 1 hour."],
    button: { label: "Sign in", url: "{{ .ConfirmationURL }}" },
    after: ["If you didn't ask to sign in with {{ .Email }}, you can ignore this email."],
    footer: FOOTER,
  },
  "reset-password": {
    subject: "Reset your Unspool password",
    preview: "Tap to pick a new password. The link works once, for 1 hour.",
    hero: "reset",
    heroAlt: "Pick a new password",
    headline: "Reset your password",
    body: ["Someone (we hope you) asked to reset the password for {{ .Email }}. Tap the button to pick a new one."],
    button: { label: "Pick a new password", url: "{{ .ConfirmationURL }}" },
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
    button: { label: "Confirm the change", url: "{{ .ConfirmationURL }}" },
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
    const stray = html.match(/\{\{(?! \.(Token|Email|NewEmail|ConfirmationURL) \}\})/);
    if (stray) throw new Error(`${name}: stray "{{" in the template`);
    fs.writeFileSync(path.join(out, `${name}.html`), html + "\n");
    console.log(`${name}.html  subject: ${subject}`);
  }
}
