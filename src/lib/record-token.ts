import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Signed, short-lived links for the download recorder: one to open /record/<reelId> (which plays any reel without an
// account) and one for its "done" callback. Each token is good for one purpose only, and they are signed with a key
// the recorder never sees: RENDER_SECRET is the bearer sent TO the recorder, so anyone holding it (the recorder's
// host, its logs, a leaked worker env) could otherwise sign a record link for any reel and watch it.

export type RecordPurpose = "record" | "done";

const key = () => {
  const base = process.env.RECORD_TOKEN_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return base && process.env.RENDER_SECRET ? createHash("sha256").update(`unspool-record-token:${base}`).digest() : null;
};
const sign = (k: Buffer, purpose: RecordPurpose, reelId: string, exp: number) => createHmac("sha256", k).update(`${purpose}:${reelId}:${exp}`).digest("base64url");

/** A token for `reelId` and one purpose, valid for `ttlSec` seconds, or null when recording isn't configured. */
export function recordToken(reelId: string, ttlSec = 60 * 60, purpose: RecordPurpose = "record"): string | null {
  const k = key();
  if (!k) return null;
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  return `${exp}.${sign(k, purpose, reelId, exp)}`;
}

export function checkRecordToken(reelId: string, token: string | undefined, purpose: RecordPurpose = "record"): boolean {
  const k = key();
  if (!k || !token) return false;
  const [e, sig] = token.split(".");
  const exp = Number(e);
  if (!Number.isFinite(exp) || exp < Date.now() / 1000 || !sig) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(k, purpose, reelId, exp));
  return a.length === b.length && timingSafeEqual(a, b);
}
