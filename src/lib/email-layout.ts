// Unspool's email layout: logo, animated banner, headline, text, button and footer, as HTML and plain text. No secrets
// and no server-only imports, so scripts can use it too (scripts/auth-email-templates.mts builds the Supabase
// sign-in emails from it). Sending is in email.ts.

export type Mail = { to: string; subject: string; text: string; html: string; /** One-click unsubscribe link for this recipient. */ unsubscribe?: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Where the email images live (public/email, public/email-logo.png): always the live site, whatever deployment sends. */
const ASSETS = "https://www.unspool.cc";

/**
 * The animated banners at the top of each email (public/email/<name>.gif, drawn by scripts/email-heroes). Each loops,
 * and its first frame is a finished picture for mail apps that don't animate GIFs.
 */
export type Hero = "brand" | "ready" | "plus" | "pro" | "ultra" | "credits" | "trial" | "reminder" | "reminder-3h" | "alert" | "security" | "lead" | "welcome" | "reset" | "email-change";

/** One email, in parts; letter() lays it out (HTML and plain text) the same way for every email Unspool sends. */
export type Letter = {
  subject: string;
  /** The line mail apps show after the subject in the inbox. Defaults to the first paragraph. */
  preview?: string;
  hero?: Hero;
  /** What the banner says, for people who don't load images. */
  heroAlt?: string;
  headline: string;
  /** Paragraphs above the button. Web addresses and email addresses in them become links. */
  body: string[];
  /** A code to type in, shown large under the paragraphs (the Supabase templates pass {{ .Token }}). */
  code?: string;
  /** A boxed note under the paragraphs: a bold line and an optional smaller one (a deadline, a date to act by). */
  notice?: { title: string; detail?: string };
  /** A ticked list under the paragraphs (what a plan includes, the details of a request). */
  list?: string[];
  button?: { label: string; url: string };
  /** Smaller paragraphs under the button. */
  after?: string[];
  footer: string;
  /** This recipient's one-click unsubscribe link: shown in the footer and sent as the List-Unsubscribe header. */
  unsubscribe?: string;
  /** The color of the card's top edge and the button: coral for alerts, lime otherwise. */
  tone?: "alert";
};

const C = { bg: "#0f1d18", surf: "#152820", line: "#24402f", ink: "#e9f0e4", text: "#c9d6cc", muted: "#8ea595", lime: "#d3f05a", coral: "#ff8b6c" };
const UI = "'Instrument Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const HEAD = "Unbounded,'Instrument Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

/** Escaped text with its web and email addresses turned into links (trailing punctuation stays outside the link). */
function linked(s: string) {
  return esc(s)
    .replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" style="color:${C.lime};text-decoration:underline">${u.replace(/^https?:\/\//, "")}</a>`)
    .replace(/(^|[\s(])([\w.+-]+@[\w-]+(?:\.[\w-]+)+)(?=$|[\s).,;:!?])/g, (_m, pre, a) => `${pre}<a href="mailto:${a}" style="color:${C.lime};text-decoration:underline">${a}</a>`)
    .replace(/\n/g, "<br>");
}

// Motion for the mail apps that play CSS animations (Apple Mail on iPhone, iPad and Mac, Samsung Mail): the parts rise
// in one after another and the button breathes. Elements are fully visible without it: only the keyframes ever start
// below full opacity, so an app that drops the animation shows the finished email. Nothing moves for people who ask for
// less motion.
// Gmail's iPhone/iPad app forces its own dark mode and turns light text dark (the welcome email read dim grey on
// dark green, Dec 11). Only Gmail matches "u + .body": these two blend layers flip its inverted text back to light.
const STYLE = `:root{color-scheme:dark;supported-color-schemes:dark}
u + .body .gs{background:#000;mix-blend-mode:screen}
u + .body .gd{background:#000;mix-blend-mode:difference}
body{margin:0;padding:0;background:${C.bg};-webkit-text-size-adjust:100%}
a{color:${C.lime}}
@keyframes u-rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@keyframes u-pop{0%{opacity:0;transform:scale(.3)}70%{transform:scale(1.15)}100%{opacity:1;transform:none}}
@keyframes u-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}
@keyframes u-glow{0%,100%{box-shadow:0 0 0 0 rgba(211,240,90,0)}50%{box-shadow:0 0 0 6px rgba(211,240,90,.18)}}
@media (prefers-reduced-motion:no-preference){
.u-r{animation:u-rise .7s cubic-bezier(.2,.8,.2,1) both}
.u-1{animation-delay:.12s}.u-2{animation-delay:.24s}.u-3{animation-delay:.36s}.u-4{animation-delay:.48s}.u-5{animation-delay:.6s}.u-6{animation-delay:.72s}
.u-tick{display:inline-block;animation:u-pop .5s cubic-bezier(.2,.8,.2,1) both}
.u-btn{animation:u-rise .7s .5s cubic-bezier(.2,.8,.2,1) both,u-breathe 2.6s 1.6s ease-in-out infinite}
.u-btn a{animation:u-glow 2.6s 1.6s ease-in-out infinite}
}
@media (max-width:600px){.u-pad{padding-left:22px!important;padding-right:22px!important}.u-h1{font-size:25px!important}.u-outer{padding:14px 8px!important}}`;

/** Text wrapped in the Gmail blend layers (inert in every other mail app). */
const gm = (html: string) => `<span class="gs" style="display:inline"><span class="gd" style="display:inline">${html}</span></span>`;

/** HTML and plain text for one email, in Unspool's layout: logo, animated banner, headline, text, button, footer. */
export function letter(l: Letter): Omit<Mail, "to"> {
  const accent = l.tone === "alert" ? C.coral : C.lime;
  const preview = (l.preview ?? l.body[0] ?? "").replace(/\s+/g, " ").slice(0, 140);
  let step = 1;
  const delay = () => `u-r u-${Math.min(6, step++)}`;
  const para = (p: string, size = 16, color = C.text) =>
    `<p class="${delay()}" style="margin:0 0 14px;font-family:${UI};font-size:${size}px;line-height:1.6;color:${color}">${gm(linked(p))}</p>`;

  // Built in reading order, so each part rises in after the one above it.
  const body = l.body.map((p) => para(p)).join("\n");
  const code = l.code
    ? `<table role="presentation" class="${delay()}" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:6px 0 20px"><tr><td bgcolor="${accent}" style="background:${accent};padding:18px 8px;text-align:center;font-family:Menlo,Consolas,'Courier New',monospace;font-size:36px;font-weight:800;letter-spacing:10px;color:${C.bg}">${esc(l.code)}</td></tr></table>`
    : "";

  const notice = l.notice
    ? `<table role="presentation" class="${delay()}" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:6px 0 20px"><tr><td bgcolor="${C.bg}" style="background:${C.bg};border:1px solid ${C.line};border-left:3px solid ${accent};padding:18px 20px">
<p style="margin:0;font-family:${UI};font-size:17px;line-height:1.45;font-weight:700;color:${C.ink}">${gm(linked(l.notice.title))}</p>${
        l.notice.detail ? `\n<p style="margin:10px 0 0;font-family:${UI};font-size:13px;line-height:1.55;color:${C.muted}">${gm(linked(l.notice.detail))}</p>` : ""
      }</td></tr></table>`
    : "";

  const list = l.list?.length
    ? `<table role="presentation" class="${delay()}" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:4px 0 18px">${l.list
        .map(
          (item, i) => `<tr><td width="30" valign="top" style="padding:3px 0 9px"><span class="u-tick" style="animation-delay:${(0.5 + i * 0.12).toFixed(2)}s;display:inline-block;width:20px;height:20px;line-height:20px;background:${accent};color:${C.bg};font-family:${UI};font-size:13px;font-weight:700;text-align:center">&#10003;</span></td>
<td valign="top" style="padding:2px 0 9px;font-family:${UI};font-size:16px;line-height:1.5;color:${C.ink}">${gm(linked(item))}</td></tr>`,
        )
        .join("")}</table>`
    : "";

  const after = (l.after ?? []).map((p) => para(p, 14, C.muted)).join("\n");

  // A "bulletproof" button: a real table cell with a background, so it still looks like a button in Outlook.
  const button = l.button
    ? `<table role="presentation" class="u-btn" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 22px"><tr><td bgcolor="${accent}" style="background:${accent}">
<a href="${esc(l.button.url)}" style="display:inline-block;padding:15px 26px;font-family:${UI};font-size:16px;font-weight:700;line-height:1.2;color:${C.bg};text-decoration:none">${esc(l.button.label)} &rarr;</a></td></tr></table>`
    : "";

  const hero = l.hero
    ? `<tr><td style="padding:0;line-height:0;font-size:0"><img src="${ASSETS}/email/${l.hero}.gif" width="558" alt="${esc(l.heroAlt ?? l.headline)}" style="display:block;width:100%;max-width:558px;height:auto;border:0;outline:none;color:${C.ink};font-family:${UI};font-size:18px;line-height:1.4;background:${C.bg}"></td></tr>`
    : "";

  const unsub = l.unsubscribe ? ` <a href="${esc(l.unsubscribe)}" style="color:${C.muted};text-decoration:underline">Unsubscribe</a>` : "";

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${esc(l.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@700&amp;family=Instrument+Sans:wght@500;700&amp;display=swap" rel="stylesheet">
<style>${STYLE}</style></head>
<body class="body" style="margin:0;padding:0;background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(preview)}${"&#8199;&#65279;&#847; ".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg}"><tr><td align="center" class="u-outer" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td style="padding:0 2px 18px"><a href="${ASSETS}" style="text-decoration:none"><img src="${ASSETS}/email-logo.png" width="148" height="37" alt="unspool" style="display:block;border:0;color:${C.ink};font-family:${HEAD};font-size:22px;font-weight:700"></a></td></tr>
<tr><td bgcolor="${C.surf}" style="background:${C.surf};border:1px solid ${C.line};border-top:3px solid ${accent}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${hero}
<tr><td class="u-pad" style="padding:30px 32px 12px">
<h1 class="u-r u-h1" style="margin:0 0 16px;font-family:${HEAD};font-size:28px;line-height:1.2;font-weight:700;letter-spacing:-0.3px;color:${C.ink}">${gm(esc(l.headline))}</h1>
${body}
${notice}${code}${list}${button}
${after}
</td></tr></table></td></tr>
<tr><td style="padding:20px 6px 8px;font-family:${UI};font-size:12px;line-height:1.6;color:${C.muted};text-align:center">${gm(linked(l.footer) + unsub)}</td></tr>
<tr><td style="padding:0 6px;font-family:${UI};font-size:12px;line-height:1.6;color:${C.muted};text-align:center"><a href="${ASSETS}" style="color:${C.muted};text-decoration:none">Unspool &middot; turn any document into reels</a></td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    l.headline,
    ...l.body,
    ...(l.notice ? [[l.notice.title, l.notice.detail].filter(Boolean).join("\n")] : []),
    ...(l.code ? [`Your code: ${l.code}`] : []),
    ...(l.list?.length ? [l.list.map((i) => `- ${i}`).join("\n")] : []),
    ...(l.button ? [`${l.button.label}: ${l.button.url}`] : []),
    ...(l.after ?? []),
    `--\n${l.footer}${l.unsubscribe ? `\nUnsubscribe: ${l.unsubscribe}` : ""}`,
  ].join("\n\n");

  return { subject: l.subject, text, html, ...(l.unsubscribe ? { unsubscribe: l.unsubscribe } : {}) };
}

/** An email written as one block of text (owner broadcasts): the subject as the headline, paragraphs split on blank lines. */
export function compose(subject: string, message: string, footer: string, more: Partial<Letter> = {}): Omit<Mail, "to"> {
  return letter({ subject, headline: subject, hero: "brand", body: message.trim().split(/\n{2,}/), footer, ...more });
}

