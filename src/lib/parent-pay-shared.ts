// "Ask a parent to pay": the parts that are safe in the browser too (no secrets, no server calls). The server side
// (links, the switch, Stripe) is lib/parent-pay.ts.

/** How long a link works after it's made. */
export const PARENT_LINK_DAYS = 7;

/** A link's code: 18 random bytes as base64url (144 bits), so it can't be guessed. Nothing about the student is in it. */
export const CODE_BYTES = 18;
export const CODE_RE = /^[A-Za-z0-9_-]{24}$/;
export const isParentCode = (v: unknown): v is string => typeof v === "string" && CODE_RE.test(v);

/** The checkout the student backed out of, which the parent's checkout mirrors: the free trial, or Plus outright. */
export type ParentKind = "trial" | "subscription";
export const isParentKind = (v: unknown): v is ParentKind => v === "trial" || v === "subscription";

/**
 * "j•••@g•••.com": enough for a parent to recognise their child's account, never the address itself. Only the first
 * letter of the name and of the mail provider, and the ending (.com, .org...), are kept.
 */
export function maskEmail(email: string | null | undefined): string {
  const e = (email ?? "").trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at < 1 || at === e.length - 1) return "your student";
  const local = e.slice(0, at);
  const domain = e.slice(at + 1);
  const dot = domain.lastIndexOf(".");
  const tld = dot > 0 ? domain.slice(dot + 1).replace(/[^a-z]/g, "").slice(0, 6) : "";
  const dom = domain[0]?.replace(/[^a-z0-9]/g, "") || "•";
  const first = local[0]?.replace(/[^a-z0-9]/g, "") || "•";
  return `${first}•••@${dom}•••${tld ? `.${tld}` : ""}`;
}

/**
 * The first name a sign-in provider gave (Google's given_name, or the first word of the full name), cleaned to
 * letters, apostrophes and hyphens and kept short. Null when there isn't a usable one (email sign-ups have none).
 */
export function firstNameFrom(meta: unknown): string | null {
  if (!meta || typeof meta !== "object") return null;
  const m = meta as Record<string, unknown>;
  for (const k of ["given_name", "first_name", "full_name", "name"]) {
    const raw = typeof m[k] === "string" ? (m[k] as string) : "";
    const word = raw.trim().split(/\s+/)[0] ?? "";
    // An address or a link where a name should be: not a name.
    if (/[@/:]/.test(word)) continue;
    // Letters (any alphabet), apostrophes and hyphens only: nothing that could be a link, an address or markup.
    const clean = word.normalize("NFC").replace(/[^\p{L}\p{M}'’-]/gu, "").slice(0, 24);
    if (clean.length >= 2 && /\p{L}/u.test(clean)) return clean[0].toLocaleUpperCase() + clean.slice(1);
  }
  return null;
}

/** What the student sends with the link: who it's from is left to the student (it goes from their own phone). */
export function shareMessage(url: string): string {
  return `Could you pay for my Unspool study plan? I don't have a card. This page explains what it is and the price, and you can pay on your phone: ${url}`;
}

/** A text message with the words filled in ("sms:" with a body works on iPhone and Android). */
export const smsHref = (text: string) => `sms:?&body=${encodeURIComponent(text)}`;
export const whatsappHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** "Dec 24" in the reader's own words, for "works until". */
export function shortDate(iso: string, timeZone?: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(timeZone ? { timeZone } : {}) });
  } catch {
    return "";
  }
}
