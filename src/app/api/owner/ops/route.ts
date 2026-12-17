import { createHash, timingSafeEqual } from "node:crypto";
import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { adminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

// The owner panel's "Agents" page (/owner/ops): a live snapshot of the work Claude runs for the owner (workflows,
// agents, pull requests, report emails, the agents' machine). The agents' machine pushes it about once a minute
// (POST, with the ingest token whose sha256 is in ops_board.token_hash); the owner reads it (GET). The snapshot holds
// no customer data: workflow and agent names, pull request titles, counts and timings.

const MAX_CHARS = 400_000;
const TOKEN = /^Bearer ([A-Za-z0-9_-]{40,128})$/;

async function owner() {
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId) return { fail: error(404, "Not found") };
  if (await ownerNeedsUnlock(viewer.realUserId)) return { fail: error(403, "Unlock the owner panel with Face ID.", { code: "locked" }) };
  return { viewer };
}

export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  const o = await owner();
  if (o.fail) return o.fail;
  const { data, error: e } = await adminClient().from("ops_board").select("payload,updated_at").eq("id", true).maybeSingle();
  if (e) {
    console.error("[owner/ops] read failed", e.message);
    return error(500, "Couldn't read the agents board.");
  }
  const row = data as { payload: unknown; updated_at: string } | null;
  return json({ payload: row?.payload ?? null, updatedAt: row?.updated_at ?? null });
}

/** sha256 of the ingest token, re-read at most once a minute per instance, so junk tokens never reach the database. */
let hashCache: { hash: Buffer | null; at: number } | null = null;
async function ingestHash(): Promise<Buffer | null | "down"> {
  if (hashCache && Date.now() - hashCache.at < 60_000) return hashCache.hash;
  const { data, error: e } = await adminClient().from("ops_board").select("token_hash").eq("id", true).maybeSingle();
  if (e) {
    console.error("[owner/ops] token read failed", e.message);
    return "down";
  }
  const want = (data as { token_hash: string | null } | null)?.token_hash;
  hashCache = { hash: want && /^[0-9a-f]{64}$/.test(want) ? Buffer.from(want, "hex") : null, at: Date.now() };
  return hashCache.hash;
}

const LISTS = ["workflows", "prs", "emails", "notes", "history"] as const;
const isObj = (v: unknown) => v !== null && typeof v === "object" && !Array.isArray(v);

/** The agents' machine pushes a new snapshot. 401 for anything without the right token; nothing else is said. */
export async function POST(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const m = TOKEN.exec(req.headers.get("authorization") ?? "");
  if (!m) return error(401, "Unauthorized");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_CHARS) return error(413, "Too large");
  const want = await ingestHash();
  if (want === "down") return error(503, "Try again shortly");
  if (!want || !timingSafeEqual(createHash("sha256").update(m[1]).digest(), want)) return error(401, "Unauthorized");
  const text = await req.text();
  if (text.length > MAX_CHARS) return error(413, "Too large");
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return error(400, "Bad JSON");
  }
  // A bad push never replaces the last good one: the board renders these lists element by element.
  const p = payload as Record<string, unknown>;
  if (!isObj(payload) || p.v !== 1 || !LISTS.every((k) => p[k] === undefined || (Array.isArray(p[k]) && (p[k] as unknown[]).every(isObj)))) return error(400, "Bad snapshot");
  const { error: e } = await adminClient().from("ops_board").update({ payload, updated_at: new Date().toISOString() }).eq("id", true);
  if (e) {
    console.error("[owner/ops] write failed", e.message);
    return error(500, "Write failed");
  }
  return json({ ok: true });
}
