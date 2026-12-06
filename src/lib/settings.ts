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
