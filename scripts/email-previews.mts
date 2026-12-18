// Renders every email Unspool sends into one folder (HTML and plain text per email, plus index.html linking them),
// with the letter-building functions the app itself uses, and checks each one: the banner exists in public/email, the
// button link and unsubscribe link (where there is one) are in both versions, and no template placeholder is left.
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/email-previews.mts [out-dir]
// The Supabase account emails come from scripts/auth-email-templates.mts, with sample values in place of Supabase's
// {{ .Token }}-style variables. A few emails are written inline in their API routes (owner alerts, demo requests,
// owner broadcasts): those are mirrored below with the same arguments, so keep them in step when the routes change.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Stripe from "stripe";
import { compose, letter, type Mail } from "../src/lib/email-layout";
import { welcomeLetter } from "../src/lib/welcome-email";
import { readyLetter } from "../src/lib/ready-email";
import { failureAlertLetter } from "../src/lib/failure-alert";
import { changeThanks, subscriptionThanks, topupThanks } from "../src/lib/thank-you";
import { confirmation, reminder } from "../src/lib/trial-notice";
import { nudgeLetter } from "../src/lib/checkout-nudge-letter";
import { TEMPLATES } from "./auth-email-templates.mts";

const SITE = "https://www.unspool.cc";
// The live site's links, as production sends them (siteUrl() falls back to localhost).
process.env.NEXT_PUBLIC_SITE_URL ??= SITE;
const DOC = "00000000-0000-4000-8000-000000000000";
const UNSUB = `${SITE}/api/unsubscribe?e=sample&t=sample`;
const out = path.resolve(process.argv[2] ?? path.join(os.tmpdir(), "unspool-email-previews"));

/** A trialing subscription as Stripe sends it, with only what the trial emails read. */
function trialSub(days: number, cents: number): Stripe.Subscription {
  const start = Math.floor(Date.now() / 1000);
  return {
    id: "sub_sample",
    status: "trialing",
    trial_start: start,
    trial_end: start + days * 86_400,
    metadata: { tier: "plus" },
    discounts: [],
    items: { data: [{ price: { unit_amount: cents, currency: "usd", recurring: { interval: "week", interval_count: 1 } } }] },
  } as unknown as Stripe.Subscription;
}
const oneDay = trialSub(1, 599);
const week = trialSub(7, 599);

/**
 * Supabase's template variables, filled in the way Supabase does when it sends. TokenHash and SiteURL aren't used by
 * the templates here yet, but the sign-in work on qa/auth links its buttons with them: filling them now keeps the
 * "no placeholder left" check passing once that lands.
 */
const fill = (s: string) =>
  s
    .replaceAll("{{ .Token }}", "482913")
    .replaceAll("{{ .TokenHash }}", "sample")
    .replaceAll("{{ .SiteURL }}", SITE)
    .replaceAll("{{ .Email }}", "you@example.com")
    .replaceAll("{{ .NewEmail }}", "new@example.com")
    .replaceAll("{{ .ConfirmationURL }}", `${SITE}/auth/callback?code=sample`);
const auth = (name: string): Omit<Mail, "to"> => {
  const m = letter(TEMPLATES[name]);
  return { subject: fill(m.subject), html: fill(m.html), text: fill(m.text) };
};

const EMAILS: Record<string, { mail: Omit<Mail, "to">; button?: string; source: string }> = {
  welcome: { mail: welcomeLetter(), button: `${SITE}/studio`, source: "src/lib/welcome-email.ts" },
  "reels-ready": { mail: readyLetter(DOC, "Cell biology, chapter 4", UNSUB), button: `${SITE}/s/${DOC}`, source: "src/lib/ready-email.ts" },
  "trial-confirmation": { mail: confirmation(oneDay, oneDay.trial_end! * 1000), button: SITE, source: "src/lib/trial-notice.ts" },
  "trial-reminder-3h": { mail: reminder(oneDay, oneDay.trial_end! * 1000), button: `${SITE}/profile`, source: "src/lib/trial-notice.ts" },
  "trial-confirmation-7d": { mail: confirmation(week, week.trial_end! * 1000), button: SITE, source: "src/lib/trial-notice.ts (trials over 36 hours)" },
  "trial-reminder-1d": { mail: reminder(week, week.trial_end! * 1000), button: `${SITE}/profile`, source: "src/lib/trial-notice.ts (trials over 36 hours)" },
  "thanks-subscription": { mail: subscriptionThanks("plus", false, false), button: SITE, source: "src/lib/thank-you.ts" },
  "thanks-after-trial": { mail: subscriptionThanks("plus", false, true), button: SITE, source: "src/lib/thank-you.ts" },
  "thanks-upgrade": { mail: changeThanks("pro", false), button: SITE, source: "src/lib/thank-you.ts" },
  "thanks-topup": { mail: topupThanks(60), button: SITE, source: "src/lib/thank-you.ts" },
  "checkout-nudge": { mail: nudgeLetter(`${SITE}/s/${DOC}`, UNSUB), button: `${SITE}/s/${DOC}`, source: "src/lib/checkout-nudge-letter.ts" },
  "alert-uploads-failing": { mail: failureAlertLetter(2, "bad_key"), button: `${SITE}/owner`, source: "src/lib/failure-alert.ts" },
  // Mirrors src/lib/voice-repair.ts (alertIfVoiceDown).
  "alert-silent-reels": {
    mail: letter({
      subject: "⚠️ Unspool: reels are being made without a voiceover",
      tone: "alert",
      hero: "alert",
      heroAlt: "Unspool needs a look",
      headline: "New reels are coming out silent",
      body: ["The voice service is failing. Check TTS_PROVIDER, ELEVENLABS_API_KEY and OPENAI_API_KEY in Vercel.", "Last error: OpenAI 429: insufficient_quota"],
      button: { label: "Open the owner panel", url: `${SITE}/owner` },
      after: ["Once it works again, silent reels get their voiceover added automatically: right after the next reel that voices fine, and in the daily cleanup run."],
      footer: "Automatic alert from Unspool.",
    }),
    button: `${SITE}/owner`,
    source: "src/lib/voice-repair.ts (mirrored)",
  },
  // Mirrors src/app/api/owner/passkey/register/route.ts.
  "alert-passkey-added": {
    mail: letter({
      subject: "Unspool: a Face ID device was added to the owner panel",
      tone: "alert",
      hero: "security",
      heroAlt: "New Face ID device added",
      headline: "A Face ID device was added",
      body: ["Face ID for the Unspool owner panel was just added on iPhone."],
      after: ["If this wasn't you, delete the passkey row from owner_passkeys in Supabase and sign out everywhere."],
      footer: "Automatic security alert from Unspool.",
    }),
    source: "src/app/api/owner/passkey/register/route.ts (mirrored)",
  },
  // Mirrors src/app/api/demo-request/route.ts.
  "demo-request": {
    mail: letter({
      subject: "Demo request: Example School (26-100)",
      hero: "lead",
      heroAlt: "New demo request",
      headline: "Example School wants a demo",
      body: ["A new enterprise demo request came in from the Teams page."],
      list: ["Name: Sam Sample", "Work email: sam@example.com", "Company: Example School", "Team size: 26-100"],
      after: ["What they'd turn into reels:\nLecture slides for first-year biology.", "Reply to sam@example.com to book the demo."],
      button: { label: "Reply to Sam Sample", url: "mailto:sam@example.com" },
      footer: "Sent by the Request a demo form on unspool.cc/teams.",
    }),
    button: "mailto:sam@example.com",
    source: "src/app/api/demo-request/route.ts (mirrored)",
  },
  // Mirrors src/app/api/owner/route.ts (the owner panel's test email and broadcasts).
  "owner-test": {
    mail: compose("Unspool test email", "This is a test email from the Unspool owner panel. If you can read it, sending works.", "Sent from the Unspool owner panel.", { headline: "Sending works" }),
    source: "src/app/api/owner/route.ts (mirrored)",
  },
  "owner-broadcast": {
    mail: compose("New: reels in Spanish", "You can now make reels in Spanish.\n\nUpload a document in Spanish and the reels come out in Spanish.", "You're getting this because you have an Unspool account.", { unsubscribe: UNSUB }),
    source: "src/app/api/owner/route.ts (mirrored)",
  },
  "account-signup-code": { mail: auth("confirm-signup"), source: "scripts/auth-email-templates.mts (Supabase: Confirm signup)" },
  "account-magic-link": { mail: auth("magic-link"), button: `${SITE}/auth/confirm?token_hash=sample&type=magiclink`, source: "scripts/auth-email-templates.mts (Supabase: Magic link)" },
  "account-reset-password": { mail: auth("reset-password"), button: `${SITE}/auth/confirm?token_hash=sample&type=recovery&next=%2Freset`, source: "scripts/auth-email-templates.mts (Supabase: Reset password)" },
  "account-change-email": { mail: auth("change-email"), button: `${SITE}/auth/confirm?token_hash=sample&type=email_change`, source: "scripts/auth-email-templates.mts (Supabase: Change email address)" },
};

const problems: string[] = [];
const heroes = new Set(fs.readdirSync(path.resolve(import.meta.dirname, "../public/email")));
fs.mkdirSync(out, { recursive: true });
const rows: string[] = [];
for (const [name, { mail, button, source }] of Object.entries(EMAILS)) {
  const fail = (what: string) => problems.push(`${name}: ${what}`);
  for (const m of mail.html.matchAll(/\/email\/([\w-]+\.gif)/g)) if (!heroes.has(m[1])) fail(`banner public/email/${m[1]} doesn't exist`);
  if (/\{\{/.test(mail.html + mail.text + mail.subject)) fail("a template placeholder was left in");
  if (button && !(mail.html.includes(`href="${button.replaceAll("&", "&amp;")}"`) && mail.text.includes(button))) fail(`button link ${button} missing from the HTML or the text`);
  if (mail.unsubscribe && !(mail.html.includes(mail.unsubscribe.replaceAll("&", "&amp;")) && mail.text.includes(`Unsubscribe: ${mail.unsubscribe}`))) fail("unsubscribe link missing from the HTML or the text");
  if (/reply\s+"?stop"?/i.test(mail.text)) fail('asks for a "stop" reply, which nothing reads: use the unsubscribe link');
  fs.writeFileSync(path.join(out, `${name}.html`), mail.html);
  fs.writeFileSync(path.join(out, `${name}.txt`), `Subject: ${mail.subject}\n\n${mail.text}\n`);
  rows.push(`<li><a href="${name}.html">${name}</a>: ${mail.subject.replace(/</g, "&lt;")} <small>(${source}, ${mail.html.length} bytes)</small></li>`);
}
// The ready email is optional mail: it must carry a working way to stop it.
if (!EMAILS["reels-ready"].mail.unsubscribe) problems.push("reels-ready: no unsubscribe link");
fs.writeFileSync(path.join(out, "index.html"), `<!doctype html><meta charset="utf-8"><title>Unspool emails</title><ul>${rows.join("\n")}</ul>`);
console.log(`${Object.keys(EMAILS).length} emails written to ${out}`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
