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
// Gmail's iPhone app turns every email to "dark mode" by inverting its colors, even one that is already dark: the
// green page and card came out pale mint with dark grey text. Two fixes, both invisible everywhere else:
// - Backgrounds are also painted as a one-color background-image (fill()), which Gmail leaves alone.
// - Text sits in two nested spans (onDark() / onLight()) that the GMAIL style block blends back to the intended color:
//   Gmail's inversion turns the spans' black/white backgrounds and the text around, and the "difference" blend turns
//   them around again. "u + .body" only matches inside Gmail, and with no inversion the blends change nothing.
const fill = (c: string) => `background:${c};background-image:linear-gradient(${c},${c})`;
/** Light text on a dark background (headline, paragraphs, links, footer). */
const onDark = (html: string) => `<span class="g-s"><span class="g-d">${html}</span></span>`;
/** Dark text on a light background (button, code, ticks). */
const onLight = (html: string) => `<span class="g-m"><span class="g-w">${html}</span></span>`;
const GMAIL = `u + .body .g-s{background:#000;mix-blend-mode:screen}u + .body .g-d{background:#000;mix-blend-mode:difference}u + .body .g-m{background:#000;mix-blend-mode:multiply}u + .body .g-w{background:#fff;mix-blend-mode:difference}`;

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
const STYLE = `:root{color-scheme:dark;supported-color-schemes:dark}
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

/** HTML and plain text for one email, in Unspool's layout: logo, animated banner, headline, text, button, footer. */
export function letter(l: Letter): Omit<Mail, "to"> {
  const accent = l.tone === "alert" ? C.coral : C.lime;
  const preview = (l.preview ?? l.body[0] ?? "").replace(/\s+/g, " ").slice(0, 140);
  let step = 1;
  const delay = () => `u-r u-${Math.min(6, step++)}`;
  const para = (p: string, size = 16, color = C.text) =>
    `<p class="${delay()}" style="margin:0 0 14px;font-family:${UI};font-size:${size}px;line-height:1.6;color:${color}">${onDark(linked(p))}</p>`;

  // Built in reading order, so each part rises in after the one above it.
  const body = l.body.map((p) => para(p)).join("\n");
  const code = l.code
    ? `<table role="presentation" class="${delay()}" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:6px 0 20px"><tr><td bgcolor="${accent}" style="${fill(accent)};padding:18px 8px;text-align:center;font-family:Menlo,Consolas,'Courier New',monospace;font-size:36px;font-weight:800;letter-spacing:10px;color:${C.bg}">${onLight(esc(l.code))}</td></tr></table>`
    : "";

  const list = l.list?.length
    ? `<table role="presentation" class="${delay()}" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:4px 0 18px">${l.list
        .map(
          (item, i) => `<tr><td width="30" valign="top" style="padding:3px 0 9px"><span class="u-tick" style="animation-delay:${(0.5 + i * 0.12).toFixed(2)}s;display:inline-block;width:20px;height:20px;line-height:20px;${fill(accent)};color:${C.bg};font-family:${UI};font-size:13px;font-weight:700;text-align:center">${onLight("&#10003;")}</span></td>
<td valign="top" style="padding:2px 0 9px;font-family:${UI};font-size:16px;line-height:1.5;color:${C.ink}">${onDark(linked(item))}</td></tr>`,
        )
        .join("")}</table>`
    : "";

  const after = (l.after ?? []).map((p) => para(p, 14, C.muted)).join("\n");

  // A "bulletproof" button: a real table cell with a background, so it still looks like a button in Outlook.
  const button = l.button
    ? `<table role="presentation" class="u-btn" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 22px"><tr><td bgcolor="${accent}" style="${fill(accent)}">
<a href="${esc(l.button.url)}" style="display:inline-block;padding:15px 26px;font-family:${UI};font-size:16px;font-weight:700;line-height:1.2;color:${C.bg};text-decoration:none">${onLight(`${esc(l.button.label)} &rarr;`)}</a></td></tr></table>`
    : "";

  const hero = l.hero
    ? `<tr><td style="padding:0;line-height:0;font-size:0"><img src="${ASSETS}/email/${l.hero}.gif" width="558" alt="${esc(l.heroAlt ?? l.headline)}" style="display:block;width:100%;max-width:558px;height:auto;border:0;outline:none;color:${C.ink};font-family:${UI};font-size:18px;line-height:1.4;background:${C.bg}"></td></tr>`
    : "";

  const unsub = l.unsubscribe ? ` <a href="${esc(l.unsubscribe)}" style="color:${C.muted};text-decoration:underline">Unsubscribe</a>` : "";

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${esc(l.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@700&amp;family=Instrument+Sans:wght@500;700&amp;display=swap" rel="stylesheet">
<style>${GMAIL}</style>
<style>${STYLE}</style></head>
<body class="body" style="margin:0;padding:0;background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(preview)}${"&#8199;&#65279;&#847; ".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="${fill(C.bg)}"><tr><td align="center" class="u-outer" bgcolor="${C.bg}" style="${fill(C.bg)};padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td style="padding:0 2px 18px"><a href="${ASSETS}" style="text-decoration:none"><img src="${ASSETS}/email-logo.png" width="148" height="37" alt="unspool" style="display:block;border:0;color:${C.ink};font-family:${HEAD};font-size:22px;font-weight:700"></a></td></tr>
<tr><td height="3" bgcolor="${accent}" style="${fill(accent)};height:3px;font-size:0;line-height:0;mso-line-height-rule:exactly">&nbsp;</td></tr>
<tr><td bgcolor="${C.line}" style="${fill(C.line)};padding:0 1px 1px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${C.surf}" style="${fill(C.surf)}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${hero}
<tr><td class="u-pad" style="padding:30px 32px 12px">
<h1 class="u-r u-h1" style="margin:0 0 16px;font-family:${HEAD};font-size:28px;line-height:1.2;font-weight:700;letter-spacing:-0.3px;color:${C.ink}">${onDark(esc(l.headline))}</h1>
${body}
${code}${list}${button}
${after}
</td></tr></table></td></tr></table></td></tr>
<tr><td style="padding:20px 6px 8px;font-family:${UI};font-size:12px;line-height:1.6;color:${C.muted};text-align:center">${onDark(linked(l.footer) + unsub)}</td></tr>
<tr><td style="padding:0 6px;font-family:${UI};font-size:12px;line-height:1.6;color:${C.muted};text-align:center"><a href="${ASSETS}" style="color:${C.muted};text-decoration:none">${onDark("Unspool &middot; turn any document into reels")}</a></td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    l.headline,
    ...l.body,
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

