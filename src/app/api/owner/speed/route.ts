import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { isOwnerEmail } from "@/lib/owner";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { adminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** The speed goal for reel 1 (owner, Dec 13): playable within 7 s of the upload. */
const TARGET_MS = 7000;

/** The steps of making reel 1 shown for each upload, in order, with the owner's names for them. */
const STEPS: [string, string][] = [
  ["start", "Start"],
  ["extract", "Read file"],
  ["call_ocr", "Read photo"],
  ["research_quick", "Look up topic"],
  ["one_shot_header", "Plan (quick)"],
  ["plan_quick", "Plan (quick)"],
  ["plan", "Plan"],
  ["write", "Write"],
  ["voice", "Voice"],
];

type Row = { document_id: string; stage: string; ms: number; created_at: string; note: string | null };
type Doc = { id: string; user_id: string | null; file_type: string | null; status: string | null; created_at: string; page_count: number | null };

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const summary = (xs: number[]) => ({ count: xs.length, mean: mean(xs), median: median(xs), underTarget: xs.length ? xs.filter((x) => x <= TARGET_MS).length / xs.length : null });

/**
 * Owner-only: how long reel 1 takes to become playable on real uploads (the owner's and test accounts left out), read
 * from public.pipeline_timings. The last upload with its steps, the recent ones, each day of the last week (is it
 * getting faster?), and each kind of upload. Kinds and times only: no titles or content.
 */
export async function GET() {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId) return error(404, "Not found");
  if (await ownerNeedsUnlock(viewer.realUserId)) return error(403, "Unlock the owner panel with Face ID.", { code: "locked" });

  const db = adminClient();
  const since = new Date(Date.now() - 8 * 864e5).toISOString();
  const { data: docRows, error: docErr } = await db
    .from("documents")
    .select("id,user_id,file_type,status,created_at,page_count")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (docErr) return error(500, "Couldn't read uploads");
  const userIds = [...new Set((docRows ?? []).map((d) => d.user_id).filter(Boolean))] as string[];
  const { data: profiles } = userIds.length ? await db.from("profiles").select("id,email").in("id", userIds) : { data: [] };
  const skip = new Set((profiles ?? []).filter((p) => isOwnerEmail(p.email) || /^owner-test-.*@unspool\.cc$/i.test(p.email ?? "")).map((p) => p.id as string));
  const docs = ((docRows ?? []) as Doc[]).filter((d) => !d.user_id || !skip.has(d.user_id));
  if (!docs.length) return json({ target: TARGET_MS, last: null, recent: [], days: [], kinds: [], now: summary([]), before: summary([]) });

  const timings: Row[] = [];
  const ids = docs.map((d) => d.id);
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db
      .from("pipeline_timings")
      .select("document_id,stage,ms,created_at,note")
      .in("document_id", ids.slice(i, i + 200))
      .in("stage", ["playable", ...STEPS.map(([s]) => s)])
      .order("created_at", { ascending: true })
      .limit(5000);
    timings.push(...((data ?? []) as Row[]));
  }
  const byDoc = new Map<string, Row[]>();
  for (const t of timings) byDoc.set(t.document_id, [...(byDoc.get(t.document_id) ?? []), t]);

  const kindOf = (d: Doc) => {
    const t = (d.file_type ?? "").toLowerCase();
    if (t === "prompt") return "typed topic";
    if (["jpg", "jpeg", "png", "heic", "webp"].includes(t)) return "photo";
    if (["md", "txt", "text"].includes(t)) return "text file";
    return t || "other";
  };
  const uploads = docs.map((d) => {
    const rows = byDoc.get(d.id) ?? [];
    const playable = rows.find((r) => r.stage === "playable" && /reel=1\b/.test(r.note ?? "")) ?? rows.find((r) => r.stage === "playable");
    const steps: { name: string; ms: number }[] = [];
    for (const [stage, name] of STEPS) {
      const r = rows.find((x) => x.stage === stage);
      if (r && r.ms > 0) steps.push({ name, ms: r.ms });
    }
    return {
      at: d.created_at,
      kind: kindOf(d),
      pages: d.page_count,
      ms: playable ? playable.ms : null,
      state: playable ? "playable" : d.status === "failed" ? "failed" : Date.now() - Date.parse(d.created_at) < 3 * 60_000 ? "making" : "no reel",
      quick: rows.some((r) => r.stage === "one_shot_header"),
      steps,
    };
  });
  const timed = uploads.filter((u) => u.ms !== null && u.ms > 0) as (typeof uploads[number] & { ms: number })[];

  const day = (iso: string) => iso.slice(0, 10);
  const days: { day: string; count: number; mean: number | null; median: number | null; underTarget: number | null }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = day(new Date(Date.now() - i * 864e5).toISOString());
    days.push({ day: d, ...summary(timed.filter((u) => day(u.at) === d).map((u) => u.ms)) });
  }
  const recentCut = Date.now() - 3 * 864e5;
  const kinds = [...new Set(timed.map((u) => u.kind))]
    .map((kind) => ({ kind, ...summary(timed.filter((u) => u.kind === kind && Date.parse(u.at) >= recentCut).map((u) => u.ms)) }))
    .filter((k) => k.count > 0)
    .sort((a, b) => b.count - a.count);
  const inWindow = (from: number, to: number) => timed.filter((u) => Date.parse(u.at) >= from && Date.parse(u.at) < to).map((u) => u.ms);
  const now = Date.now();

  return json({
    target: TARGET_MS,
    last: uploads[0] ?? null,
    recent: uploads.slice(0, 15),
    days,
    kinds,
    // Last 24 hours against the 24 before them: is it getting faster?
    now: summary(inWindow(now - 864e5, now + 1)),
    before: summary(inWindow(now - 2 * 864e5, now - 864e5)),
  });
}
