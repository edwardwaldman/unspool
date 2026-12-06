import { cache } from "react";
import { adminClient } from "./supabase/admin";

/** Site-wide switches from the owner panel (public.app_settings, one row). */
export type AppSettings = { openAccess: boolean; ownerNetworks: string[]; ownerSeen: { hash: string; at: number }[] };

/** Read once per request. A failed read means normal limits, so a database hiccup never lifts them. */
export const appSettings = cache(async (): Promise<AppSettings> => {
  const { data, error } = await adminClient().from("app_settings").select("open_access,owner_ip_hashes").eq("id", true).maybeSingle();
  if (error) console.error("[settings] read failed", error);
  const seen = parseNetworks((data?.owner_ip_hashes as string[] | null) ?? []);
  return { openAccess: Boolean(data?.open_access), ownerNetworks: seen.filter((n) => Date.now() - n.at < OWNER_NETWORK_TTL).map((n) => n.hash), ownerSeen: seen };
});

/**
 * How long a network stays trusted after the owner was last seen on it. Trust used to be forever, so signing in once
 * on school or café wifi lifted the limits for everyone on it for good.
 */
const OWNER_NETWORK_TTL = 7 * 24 * 3600e3;

/** Stored as "hash@lastSeenMs"; a bare hash (stored before expiry existed) counts as long expired. */
function parseNetworks(raw: string[]) {
  return raw.map((r) => {
    const [hash, at] = r.split("@");
    return { hash, at: Number(at) || 0 };
  });
}

/**
 * Switches for the reel pipeline, kept in public.app_settings.pipeline_flags (jsonb) so they can be flipped in the
 * database without a deploy, e.g.
 *   update app_settings set pipeline_flags = pipeline_flags || '{"lean_writer": true}' where id;
 * A missing column, a missing key or a failed read means the default (the behaviour before the flag existed).
 */
export type PipelineFlags = {
  /** Writer skips image_prompt and the 3D scene (and the 3D parts of its guide) when reels are flat and no video is rendered. Default off. */
  lean_writer?: boolean;
  /** Writer runs without thinking (Haiku-class writer only). Default off. */
  writer_no_thinking?: boolean;
  /** Model for photo and scanned-PDF reading: "sonnet", "haiku" or "opus". Default Opus. */
  ocr_model?: string;
  /** Model for typed-topic research (the quick pass too): "sonnet", "haiku" or "opus". Default Opus. */
  research_model?: string;
  /** Content check and topic title at low effort with room to answer; "no_thinking" also turns thinking off. Default off. */
  content_check_low_effort?: boolean | "no_thinking";
  /** Paid reels past the first few are made just ahead of the viewer, not all at once. Default on (false = off). */
  jit_reels?: boolean;
  /** Just-in-time reels: how many reels to keep made ahead of the furthest one reached (default 3). */
  jit_ahead?: number;
  /** Just-in-time reels: reels made straight away, before anything is watched (default 3). */
  jit_first?: number;
  /** Stage timings and token usage saved to public.pipeline_timings. Default on (false = off). */
  durable_timings?: boolean;
  /**
   * Reel 1 written ahead (a typed topic's quick draft, or a file's draft from the streaming plan) is voiced as soon as
   * its script is written, while the full research and plan carry on, instead of once its reel is saved and paid for.
   * Same lines, voice, model and settings; the take's seed comes from the document instead of the reel (the reel row
   * doesn't exist yet), so it's a different take of the same read. Used only if the saved reel 1 is that same script;
   * a draft that's dropped wastes its voice (one take). Default off.
   */
  prevoice_reel_one?: boolean;
  /**
   * A typed topic's reel 1 written from the quick research is kept even when the full plan judged doc_type or
   * sensitive differently from the quick plan (it was rewritten from scratch, about 30 s). Default off.
   */
  quick_draft_loose_fit?: boolean;
};

const FLAGS_TTL = 30_000;
let flagsCache: { at: number; flags: PipelineFlags } | null = null;
let flagsWarned = false;

/** The pipeline switches, read at most every 30 s per server instance. Never throws. */
export async function pipelineFlags(): Promise<PipelineFlags> {
  if (flagsCache && Date.now() - flagsCache.at < FLAGS_TTL) return flagsCache.flags;
  let flags: PipelineFlags = {};
  try {
    const { data, error } = await adminClient().from("app_settings").select("pipeline_flags").eq("id", true).maybeSingle();
    // Before the migration adds the column the read fails: defaults, said once per instance rather than every 30 s.
    if (error) {
      if (!flagsWarned) console.warn("[settings] pipeline flags unavailable, using defaults:", error.message);
      flagsWarned = true;
    }
    const raw = (data as { pipeline_flags?: unknown } | null)?.pipeline_flags;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) flags = raw as PipelineFlags;
  } catch (err) {
    if (!flagsWarned) console.warn("[settings] pipeline flags unavailable, using defaults:", (err as Error)?.message);
    flagsWarned = true;
  }
  flagsCache = { at: Date.now(), flags };
  return flags;
}

export async function setOpenAccess(on: boolean) {
  const { error } = await adminClient().from("app_settings").upsert({ id: true, open_access: on, updated_at: new Date().toISOString() }, { onConflict: "id" });
  return !error;
}

/** How many of the owner's recent networks stay trusted (home, phone, school...). */
const OWNER_NETWORKS = 5;

/**
 * Remember the network (salted IP hash) the verified owner is using, so test accounts made on it skip the
 * per-network free limits, for OWNER_NETWORK_TTL after the owner was last seen there. Only called for the verified
 * owner.
 */
export async function rememberOwnerNetwork(ipHash: string) {
  const { ownerSeen } = await appSettings();
  if (!ipHash) return;
  // Seen here in the last hour: nothing to update (this runs on every owner request).
  if (ownerSeen.some((n) => n.hash === ipHash && Date.now() - n.at < 3600e3)) return;
  const next = [`${ipHash}@${Date.now()}`, ...ownerSeen.filter((n) => n.hash !== ipHash && Date.now() - n.at < OWNER_NETWORK_TTL).map((n) => `${n.hash}@${n.at}`)].slice(0, OWNER_NETWORKS);
  const { error } = await adminClient().from("app_settings").update({ owner_ip_hashes: next, updated_at: new Date().toISOString() }).eq("id", true);
  if (error) console.error("[settings] remember owner network failed", error);
}
