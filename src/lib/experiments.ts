import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { CONTROL, EXPERIMENT_KEYS, isExperimentKey, isVariant, type Assignments, type ExperimentKey, type Variant } from "./experiments-shared";
import { isOwnerEmail } from "./owner";
import { adminClient } from "./supabase/admin";
import type { Profile } from "./viewer";

// Who sees which side of each A/B test (lib/experiments-shared.ts lists them). The server is the only judge: the
// checkout reads the price variant from here, never from the browser.
//
// Sticky: a visitor is put in an arm by a hash of the test's key and their visitor cookie (set by /api/track), so the
// same browser always gets the same arm. A signed-in account keeps the arm it had on its first device: the assignment is
// copied onto profiles.experiments, and from then on the profile wins on every device.
// The owner can turn a test on or off, or force a winner, in public.experiments, with no deploy (read every 30 s).

export const VISITOR_COOKIE = "unspool_vid";
/** The owner's preview of a variant ("price_week=test,card_note=control"); honoured only for the owner and owner test accounts. */
export const EXP_PREVIEW_COOKIE = "unspool_exp_preview";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 50/50 by a hash of the test's key and the visitor (or account) id. */
export function bucket(key: string, unit: string): Variant {
  const n = createHash("sha256").update(`${key}:${unit}`).digest().readUInt32BE(0);
  return n / 2 ** 32 < 0.5 ? "control" : "test";
}

/** The owner's own hash (same as the SQL check: sha256 of "unspool-owner:" + the address). */
const OWNER_HASH = "54b44c863384b307c580a620303205b8cdb121afcbe05ec2506a7aa4aaf38bed";
const ownerHash = (email: string) => createHash("sha256").update(`unspool-owner:${email.trim().toLowerCase()}`).digest("hex");
export const isOwnerTestEmail = (email: string | null | undefined) => /^owner-test-.*@unspool\.cc$/i.test(email?.trim() ?? "");
/** Left out of every result: the owner and the owner's test accounts. */
export function excludedFromResults(email: string | null | undefined) {
  if (!email) return false;
  return isOwnerEmail(email) || isOwnerTestEmail(email) || ownerHash(email) === OWNER_HASH;
}

/** forced_until: a forced arm (or the whole test) ends on its own at this moment, back to the site as before. */
export type ExperimentRow = { key: string; name: string; variants: string[]; enabled: boolean; forced_variant: string | null; forced_until: string | null; started_at: string | null; note: string | null; updated_at: string };
/** Past its forced_until: off for everyone, as if the owner had switched it off. */
export const expired = (r: Pick<ExperimentRow, "forced_until"> | undefined, now = Date.now()) => Boolean(r?.forced_until && now >= Date.parse(r.forced_until));
let cache: { at: number; rows: Map<string, ExperimentRow> } | null = null;
const TTL_MS = 30_000;

/** The experiments table, at most 30 s old. A read that fails means every test is off (the site as it was). */
export async function experimentConfig(): Promise<Map<string, ExperimentRow>> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.rows;
  const { data, error } = await adminClient().from("experiments").select("key,name,variants,enabled,forced_variant,forced_until,started_at,note,updated_at");
  if (error) {
    console.error("[experiments] config read failed", error);
    return cache?.rows ?? new Map();
  }
  cache = { at: Date.now(), rows: new Map((data as ExperimentRow[]).map((r) => [r.key, r])) };
  return cache.rows;
}
export const clearExperimentCache = () => {
  cache = null;
};

function parsePreview(raw: string | undefined): Partial<Assignments> {
  const out: Partial<Assignments> = {};
  for (const part of (raw ?? "").split(",")) {
    const [k, v] = part.split("=");
    if (isExperimentKey(k) && isVariant(v)) out[k] = v;
  }
  return out;
}

export type ExperimentWho = { userId: string | null; profile: Pick<Profile, "id" | "email"> & { experiments?: unknown } | null; isOwner?: boolean; realEmail?: string | null; email?: string | null };

/** A viewer-like object from a profile alone (usageFor has no Viewer). */
export const whoFromProfile = (profile: (Pick<Profile, "id" | "email"> & { experiments?: unknown }) | null): ExperimentWho => ({
  userId: profile?.id ?? null,
  profile,
  isOwner: isOwnerEmail(profile?.email),
  realEmail: profile?.email ?? null,
});

const storedOf = (p: ExperimentWho["profile"]): Partial<Assignments> => {
  const raw = p?.experiments;
  const out: Partial<Assignments> = {};
  if (raw && typeof raw === "object") for (const [k, v] of Object.entries(raw)) if (isExperimentKey(k) && isVariant(v)) out[k] = v;
  return out;
};

/**
 * This request's variant of every test. `record`: the tests this visitor is now exposed to (logged once per visitor in
 * experiment_assignments; `fresh` lists the ones logged just now, for the "exp" visit event). `createVisitor`: give a
 * first-time visitor the visitor cookie (route handlers only; a page render can't set cookies).
 */
export async function resolveExperiments(who: ExperimentWho, opts: { record?: ExperimentKey[]; createVisitor?: boolean } = {}): Promise<{ variants: Assignments; fresh: { key: ExperimentKey; variant: Variant }[]; preview: boolean }> {
  const variants: Assignments = { ...CONTROL };
  const fresh: { key: ExperimentKey; variant: Variant }[] = [];
  let cfg: Map<string, ExperimentRow>;
  try {
    cfg = await experimentConfig();
  } catch (err) {
    console.error("[experiments] config failed", err);
    return { variants, fresh, preview: false };
  }
  let jar: Awaited<ReturnType<typeof cookies>> | null = null;
  try {
    jar = await cookies();
  } catch {
    // Outside a request (a background job): no visitor, so only the account's stored arm counts.
  }
  let visitor = jar?.get(VISITOR_COOKIE)?.value;
  if (!visitor || !UUID.test(visitor)) {
    visitor = undefined;
    if (opts.createVisitor && jar) {
      try {
        const id = crypto.randomUUID();
        jar.set(VISITOR_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 864e2 });
        visitor = id;
      } catch {
        // Not settable here.
      }
    }
  }
  const tester = Boolean(who.isOwner) || isOwnerTestEmail(who.realEmail ?? who.email ?? who.profile?.email);
  const preview = tester ? parsePreview(jar?.get(EXP_PREVIEW_COOKIE)?.value) : {};
  const excluded = tester || excludedFromResults(who.realEmail ?? who.email ?? who.profile?.email);
  const stored = storedOf(who.profile);
  const toSave: Partial<Assignments> = {};
  const toRecord: { key: ExperimentKey; variant: Variant }[] = [];

  for (const key of EXPERIMENT_KEYS) {
    const c = cfg.get(key);
    if (preview[key]) {
      variants[key] = preview[key]!;
      continue;
    }
    if (!c?.enabled || expired(c)) continue; // off (or past its end date): control for everyone
    if (c.forced_variant && isVariant(c.forced_variant)) {
      variants[key] = c.forced_variant; // a winner forced by the owner
      continue;
    }
    let v: Variant | undefined = stored[key];
    if (!v && (visitor || who.userId)) {
      v = bucket(key, visitor ?? who.userId!);
      if (who.userId && who.profile) toSave[key] = v;
    }
    if (!v) continue; // no id to keep it sticky: control, not counted
    variants[key] = v;
    if (opts.record?.includes(key) && visitor && !excluded) toRecord.push({ key, variant: v });
  }

  const db = adminClient();
  if (who.userId && Object.keys(toSave).length) {
    // Copied onto the account, so it keeps this arm on every device.
    const merged = { ...((who.profile?.experiments as object | null) ?? {}), ...toSave };
    const { error } = await db.from("profiles").update({ experiments: merged }).eq("id", who.userId);
    if (error) console.error("[experiments] profile save failed", error);
    else if (who.profile) who.profile.experiments = merged;
  }
  if (toRecord.length && visitor) {
    const rows = toRecord.map((r) => ({ experiment: r.key, visitor_id: visitor, user_id: who.userId, variant: r.variant }));
    const { data, error } = await db.from("experiment_assignments").upsert(rows, { onConflict: "experiment,visitor_id", ignoreDuplicates: true }).select("experiment,variant");
    if (error) console.error("[experiments] exposure log failed", error);
    for (const r of (data ?? []) as { experiment: string; variant: string }[]) if (isExperimentKey(r.experiment) && isVariant(r.variant)) fresh.push({ key: r.experiment, variant: r.variant });
    if (who.userId) {
      await db.from("experiment_assignments").update({ user_id: who.userId }).eq("visitor_id", visitor).is("user_id", null);
    }
  }
  return { variants, fresh, preview: Object.keys(preview).length > 0 };
}
