import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { claimRate } from "./rate";
import { adminClient } from "./supabase/admin";
import { createClient } from "./supabase/server";

// Face ID (a WebAuthn passkey) for the owner panel. The owner registers a passkey while signed in; after that a
// signed-in owner goes straight into the panel; when signed out, /owner/unlock signs the owner in with Face ID alone.

const CHALLENGE_COOKIE = "unspool_pk_chal";
export const UNLOCK_COOKIE = "unspool_owner_unlock";
const CHALLENGE_TTL_S = 5 * 60;
export const UNLOCK_TTL_S = 12 * 60 * 60;

/** Server-only signing key; null (fail closed: nothing verifies) when no secret is configured. */
function key(): string | null {
  const base = process.env.OWNER_UNLOCK_SECRET || process.env.JOB_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return base ? createHmac("sha256", base).update("unspool:owner-passkey").digest("hex") : null;
}

function sign(payload: object): string | null {
  const k = key();
  if (!k) return null;
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${createHmac("sha256", k).update(body).digest("base64url")}`;
}

function open<T extends { exp: number }>(token: string | undefined): T | null {
  const k = key();
  if (!k || !token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const want = createHmac("sha256", k).update(body).digest();
  const got = Buffer.from(mac, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const v = JSON.parse(Buffer.from(body, "base64url").toString()) as T;
    return v.exp > Date.now() / 1000 ? v : null;
  } catch {
    return null;
  }
}

const cookieOpts = (maxAge: number) => ({ httpOnly: true, sameSite: "strict" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge });

/** The relying party: unspool.cc (so a passkey works on www and the bare domain), else the host itself (previews). */
export async function relyingParty() {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost").split(",")[0].trim();
  const hostname = host.split(":")[0];
  const proto = h.get("x-forwarded-proto")?.split(",")[0].trim() ?? (hostname === "localhost" ? "http" : "https");
  const rpID = hostname === "unspool.cc" || hostname.endsWith(".unspool.cc") ? "unspool.cc" : hostname;
  const origins = Array.from(new Set([`${proto}://${host}`, ...(rpID === "unspool.cc" ? ["https://unspool.cc", "https://www.unspool.cc"] : [])]));
  return { rpID, origins };
}

export async function setChallenge(kind: "reg" | "auth", challenge: string) {
  const token = sign({ kind, c: challenge, exp: Math.floor(Date.now() / 1000) + CHALLENGE_TTL_S });
  if (!token) return false;
  (await cookies()).set(CHALLENGE_COOKIE, token, cookieOpts(CHALLENGE_TTL_S));
  return true;
}

/**
 * The pending challenge of this kind, consumed (one use). One use is also recorded on the server: deleting the cookie
 * only stops this browser, so a copied cookie and signed response could otherwise be replayed until it expired.
 */
export async function takeChallenge(kind: "reg" | "auth"): Promise<string | null> {
  const jar = await cookies();
  const v = open<{ kind: string; c: string; exp: number }>(jar.get(CHALLENGE_COOKIE)?.value);
  jar.delete(CHALLENGE_COOKIE);
  if (!v || v.kind !== kind) return null;
  if ((await claimRate(`pkchal:${v.c}`, 1, CHALLENGE_TTL_S + 60)) !== true) return null;
  return v.c;
}

export async function setUnlocked(userId: string) {
  const token = sign({ uid: userId, exp: Math.floor(Date.now() / 1000) + UNLOCK_TTL_S });
  if (token) (await cookies()).set(UNLOCK_COOKIE, token, cookieOpts(UNLOCK_TTL_S));
}

/** The owner unlocked the panel with Face ID recently, on this browser, as this user. */
export async function isUnlocked(userId: string | null) {
  if (!userId) return false;
  const v = open<{ uid: string; exp: number }>((await cookies()).get(UNLOCK_COOKIE)?.value);
  return Boolean(v && v.uid === userId);
}

export type OwnerPasskey = { id: string; email: string; public_key: string; counter: number; transports: string[]; device: string | null };

export async function listPasskeys(): Promise<OwnerPasskey[]> {
  const { data, error } = await adminClient().from("owner_passkeys").select("id,email,public_key,counter,transports,device").order("created_at");
  if (error) throw error;
  return (data ?? []) as OwnerPasskey[];
}

/**
 * Whether the panel must be unlocked with Face ID. A signed-in owner never does: being logged in is enough, and Face ID
 * is the way in when you are NOT signed in (/owner/unlock signs you in with it). Callers have already checked that
 * userId is the verified owner; with no signed-in user the answer is always "locked".
 */
export async function ownerNeedsUnlock(userId: string | null) {
  return !userId;
}

/** When this session last really signed in (password, code, Google or Face ID), in seconds; 0 if unknown. */
async function lastSignIn(): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const amr = (data?.claims as { amr?: { timestamp?: number }[] } | undefined)?.amr ?? [];
  return Math.max(0, ...amr.map((a) => Number(a.timestamp) || 0));
}

/**
 * Step-up for owner actions that change things (open access, plans, deleting accounts, broadcasts, adding a Face ID
 * device): a Face ID unlock on this browser, or a sign-in in the last 15 minutes (12 hours before any passkey exists,
 * so the owner can't be locked out). The session must also still be live in Supabase Auth (a signed-out or revoked
 * token passes getClaims until it expires). Being signed in at all used to be enough for everything, so a stolen or
 * left-open owner session was full control.
 */
export async function ownerStepUp(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data: live, error } = await supabase.auth.getUser();
  if (error || live.user?.id !== userId) return false;
  if (await isUnlocked(userId)) return true;
  const keys = await listPasskeys().catch(() => []);
  const window = keys.length ? 15 * 60 : 12 * 60 * 60;
  return Date.now() / 1000 - (await lastSignIn()) < window;
}

export const STEP_UP_MESSAGE = "Confirm it's you first: unlock with Face ID at /owner/unlock, or log out and back in.";

/** Record an owner action (who, what, on what) in public.owner_audit. Never throws. */
export async function ownerAudit(ownerId: string | null, action: string, target?: string | null, detail?: Record<string, unknown>) {
  try {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const k = key();
    const ipHash = ip && k ? createHmac("sha256", k).update(ip).digest("hex").slice(0, 32) : null;
    const { error } = await adminClient().from("owner_audit").insert({ owner_id: ownerId, action, target: target ?? null, detail: detail ?? null, ip_hash: ipHash });
    if (error) console.error("[owner-audit] not saved", error);
  } catch (e) {
    console.error("[owner-audit] failed", e);
  }
}

const DEVICE_COOKIE = "unspool_owner_device";
const DEVICE_TTL_S = 30 * 24 * 60 * 60;

/**
 * Mark this browser as the owner's (set when the owner opens the panel). Test accounts and signed-out tests made in it
 * skip the per-network free limits. This replaces trusting the owner's whole network, which lifted every limit for
 * anyone else on the same wifi or carrier address, and was refreshed by every owner page view.
 */
export async function markOwnerDevice(userId: string) {
  const token = sign({ dev: userId, exp: Math.floor(Date.now() / 1000) + DEVICE_TTL_S });
  if (token) (await cookies()).set(DEVICE_COOKIE, token, { ...cookieOpts(DEVICE_TTL_S), sameSite: "lax" as const });
}

/** This browser was marked by the owner in the last 30 days. */
export async function isOwnerDevice() {
  return Boolean(open<{ dev: string; exp: number }>((await cookies()).get(DEVICE_COOKIE)?.value));
}
