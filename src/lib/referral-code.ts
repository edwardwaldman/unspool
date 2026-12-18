// The referral loop's plain parts, with no database or request in them (so scripts/referral-test.mts can run them
// offline): invite codes, the signed invite cookie, and the rules that decide whether a friend earns the reward.
// Web Crypto only, like anon-token.ts. The rest is in src/lib/referral.ts.

/** An invite code: 12 letters and digits (about 70 bits from the alphabet below), so codes can't be guessed. */
export const REFERRAL_CODE = /^[A-Za-z0-9]{12}$/;
/** Letters and digits without the look-alikes (0/O, 1/l/I), for codes read off a screen. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

/** A new random invite code. Rejection sampling, so every character is equally likely. */
export function newReferralCode(): string {
  let out = "";
  const limit = 256 - (256 % ALPHABET.length);
  while (out.length < 12) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    for (const b of bytes) if (b < limit && out.length < 12) out += ALPHABET[b % ALPHABET.length];
  }
  return out;
}

/** The invite cookie: which code brought this browser, and when the link was opened (first touch, 30 days). */
export const INVITE_COOKIE = "unspool_invite";
export const INVITE_MAX_AGE_S = 30 * 24 * 3600;

let keyPromise: Promise<CryptoKey | null> | null = null;
/** The signing key, or null when no server secret is set: then no invite cookie is made or accepted (never a default key). */
function key() {
  keyPromise ??= (async () => {
    const secret = process.env.IP_HASH_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!secret) return null;
    return crypto.subtle.importKey("raw", new TextEncoder().encode(`unspool-invite:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  })();
  return keyPromise;
}

const b64url = (bytes: Uint8Array) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function sig(body: string): Promise<string | null> {
  const k = await key();
  if (!k) return null;
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`invite:${body}`)));
  return b64url(mac.subarray(0, 18));
}

/**
 * The cookie value for a code opened at `openedAt` (ms): "<code>.<openedAt base 36>.<signature>", or null when no
 * server secret is set. Signed, because the time is what proves the account came after the link: a hand-made cookie
 * with an earlier time would let an existing account pass as new.
 */
export async function inviteCookieValue(code: string, openedAt: number): Promise<string | null> {
  const body = `${code}.${Math.floor(openedAt).toString(36)}`;
  const s = await sig(body);
  return s ? `${body}.${s}` : null;
}

/** The code and open time in a cookie value, or null when it's missing, malformed, not signed here, or too old. */
export async function readInviteCookie(raw: string | null | undefined, now = Date.now()): Promise<{ code: string; openedAt: number } | null> {
  if (!raw || raw.length > 100) return null;
  const [code, t, s] = raw.split(".");
  if (!code || !t || !s || !REFERRAL_CODE.test(code) || !/^[0-9a-z]{1,12}$/.test(t)) return null;
  const want = await sig(`${code}.${t}`);
  if (!want || want.length !== s.length) return null;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ s.charCodeAt(i);
  if (diff !== 0) return null;
  const openedAt = parseInt(t, 36);
  // Not from the future (a few minutes of clock skew between servers allowed), and no older than the cookie's life.
  if (!Number.isFinite(openedAt) || openedAt > now + 5 * 60_000 || now - openedAt > INVITE_MAX_AGE_S * 1000) return null;
  return { code, openedAt };
}

/** A salted one-way hash of an identifier (a browser id, an email address), for comparing without keeping it. */
export async function hashId(kind: "device" | "email", value: string): Promise<string> {
  const salt = process.env.IP_HASH_SALT ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "unspool";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:referral:${kind}:${value}`));
  return Buffer.from(digest).toString("hex").slice(0, 32);
}

/**
 * One mailbox, however it's written: lower case, without a "+tag", and for Gmail without the dots (which Gmail ignores),
 * so me+1@gmail.com and m.e@googlemail.com are the same person as me@gmail.com.
 */
export function normalizeEmail(email: string | null | undefined): string | null {
  const e = email?.trim().toLowerCase();
  if (!e || !e.includes("@")) return null;
  const at = e.lastIndexOf("@");
  let local = e.slice(0, at).split("+")[0];
  let domain = e.slice(at + 1).replace(/\.$/, "");
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return local ? `${local}@${domain}` : null;
}

/** Why a friend's account earns nothing (stored on the referral as reject_reason). */
export type RejectReason =
  | "account_before_link"
  | "blocked_email"
  | "same_person"
  | "same_device"
  | "same_network"
  | "device_shared"
  | "already_rewarded";

/** What is known about a referral when the friend's first reel is made. Every list holds salted hashes. */
export type RewardFacts = {
  /** When the friend's account was made, and when the invite link was opened in their browser (ms). */
  friendCreatedAt: number;
  openedAt: number;
  friendEmail: string | null;
  referrerEmail: string | null;
  /** blocked-email.ts's verdict on the friend's address (a temporary inbox, or one that can't take mail). */
  emailProblem: "disposable" | "undeliverable" | null;
  friendDevices: string[];
  referrerDevices: string[];
  friendNetworks: string[];
  referrerNetworks: string[];
  /** The friend's browser had already been signed in to another account when the friend's account was attributed. */
  deviceShared: boolean;
  /** Another referral with the same (normalised) friend address was already rewarded. */
  emailRewardedBefore: boolean;
};

const overlaps = (a: string[], b: string[]) => {
  const set = new Set(b.filter(Boolean));
  return a.some((x) => x && set.has(x));
};

/** The abuse rules, in order. ok: pay both sides (the monthly cap is checked in SQL, under the inviter's lock). */
export function rewardVerdict(f: RewardFacts): { ok: true } | { ok: false; reason: RejectReason } {
  if (!(f.friendCreatedAt > f.openedAt)) return { ok: false, reason: "account_before_link" };
  if (f.emailProblem) return { ok: false, reason: "blocked_email" };
  const a = normalizeEmail(f.friendEmail);
  if (!a) return { ok: false, reason: "blocked_email" };
  if (a === normalizeEmail(f.referrerEmail)) return { ok: false, reason: "same_person" };
  if (f.emailRewardedBefore) return { ok: false, reason: "already_rewarded" };
  if (overlaps(f.friendDevices, f.referrerDevices)) return { ok: false, reason: "same_device" };
  if (overlaps(f.friendNetworks, f.referrerNetworks)) return { ok: false, reason: "same_network" };
  if (f.deviceShared) return { ok: false, reason: "device_shared" };
  return { ok: true };
}

/**
 * 12:00 AM Eastern on the 1st of this month (ms): the monthly cap's calendar month, as grant_referral_reward counts it
 * in SQL. Midnight Eastern is 04:00 or 05:00 UTC, by daylight saving.
 */
export function easternMonthStart(now = Date.now()): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit" }).formatToParts(new Date(now));
  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  const hourET = (t: number) => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hour12: false }).format(new Date(t))) % 24;
  for (const h of [4, 5]) if (hourET(Date.UTC(y, m - 1, 1, h)) === 0) return Date.UTC(y, m - 1, 1, h);
  return Date.UTC(y, m - 1, 1, 5);
}

/** The switch and its numbers (public.app_settings.referrals). Off unless the owner turns it on. */
export type ReferralSettings = { enabled: boolean; reward: number; monthlyCap: number };
export const REFERRAL_DEFAULTS: ReferralSettings = { enabled: false, reward: 3, monthlyCap: 10 };

/** Whatever is stored, as safe settings: a missing or odd value means its default (and never "on" by accident). */
export function parseReferralSettings(raw: unknown): ReferralSettings {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const int = (v: unknown, min: number, max: number, fallback: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : fallback);
  return {
    enabled: o.enabled === true,
    reward: int(o.reward, 1, 50, REFERRAL_DEFAULTS.reward),
    monthlyCap: int(o.monthly_cap, 0, 1000, REFERRAL_DEFAULTS.monthlyCap),
  };
}

/** What the invite card shows. */
export type ReferralSummary =
  | { enabled: false }
  | {
      enabled: true;
      code: string;
      url: string;
      reward: number;
      monthlyCap: number;
      /** Friends whose reward was paid: in all, and this calendar month (Eastern). */
      rewarded: number;
      rewardedThisMonth: number;
      /** Friends who signed up and haven't made a reel yet. */
      waiting: number;
      /** This account was invited: "waiting" for its first reel, or "rewarded". */
      invited: "waiting" | "rewarded" | null;
    };
