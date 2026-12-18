import { rejectedInput } from "@/lib/ai-status";
import { supabaseConfigured } from "@/lib/config";
import { error, json, notConfigured } from "@/lib/http";
import { isOwnerEmail } from "@/lib/owner";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { adminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

/** The speed goal for reel 1 (owner, Dec 13): playable within 7 s of the upload. */
const TARGET_MS = 7000;
/**
 * Slower than this isn't the pipeline's speed but something else (a document started hours late, a stuck job): left
 * out of every average and shown on its own (owner, Dec 13: a 9.6 h start made one day read 1306 s).
 */
const OUTLIER_MS = 180_000;

/** The steps of making reel 1, in order, with the owner's names for them. */
const STEPS: [string, string][] = [
  ["uploaded", "Upload"],
  ["start", "Start"],
  ["extract", "Read file"],
  ["call_ocr", "Read photo/scan"],
  ["research_quick", "Look up topic"],
  ["one_shot_header", "Plan (quick)"],
  ["plan_quick", "Plan (quick)"],
  ["plan", "Plan"],
  ["write", "Write"],
  ["voice", "Voice"],
];

type Row = { document_id: string; stage: string; ms: number; note: string | null };
type Doc = { id: string; user_id: string | null; file_type: string | null; status: string | null; created_at: string; page_count: number | null; error: string | null; error_detail: string | null };

const pctile = (xs: number[], p: number) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo);
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const summary = (xs: number[]) => ({
  count: xs.length,
  mean: mean(xs),
  median: pctile(xs, 0.5),
  p90: pctile(xs, 0.9),
  fastest: xs.length ? Math.min(...xs) : null,
  slowest: xs.length ? Math.max(...xs) : null,
  underTarget: xs.length ? xs.filter((x) => x <= TARGET_MS).length / xs.length : null,
});

const kindOf = (d: Doc) => {
  const t = (d.file_type ?? "").toLowerCase();
  if (t === "prompt") return "typed topic";
  if (["jpg", "jpeg", "png", "heic", "webp"].includes(t)) return "photo";
  if (["md", "txt", "text"].includes(t)) return "text file";
  return t || "other";
};

/**
 * Owner-only: how long reel 1 takes to become playable on real uploads (the owner's and test accounts left out), read
 * from public.pipeline_timings, over 1, 7 or 30 days (?range=1|7|30) against the window before it. Times and kinds
 * only: no titles or content. Uploads slower than OUTLIER_MS are counted apart, not averaged.
 */
export async function GET(req: Request) {
  if (!supabaseConfigured) return notConfigured();
  const viewer = await getViewer();
  if (!viewer.isOwner || !viewer.realUserId) return error(404, "Not found");
  if (await ownerNeedsUnlock(viewer.realUserId)) return error(403, "Unlock the owner panel with Face ID.", { code: "locked" });

  const asked = Number(new URL(req.url).searchParams.get("range"));
  const range = asked === 1 || asked === 30 ? asked : 7;
  const now = Date.now();
  const from = now - range * 864e5;
  const prevFrom = now - 2 * range * 864e5;

  const db = adminClient();
  const docRows: Doc[] = [];
  for (let page = 0; page < 10; page++) {
    const { data, error: docErr } = await db
      .from("documents")
      .select("id,user_id,file_type,status,created_at,page_count,error,error_detail")
      .gte("created_at", new Date(prevFrom).toISOString())
      .order("created_at", { ascending: false })
      .range(page * 1000, page * 1000 + 999);
    if (docErr) return error(500, "Couldn't read uploads");
    docRows.push(...((data ?? []) as Doc[]));
    if (!data || data.length < 1000) break;
  }
  const userIds = [...new Set(docRows.map((d) => d.user_id).filter(Boolean))] as string[];
  const emails: { id: string; email: string | null }[] = [];
  for (let i = 0; i < userIds.length; i += 300) {
    const { data } = await db.from("profiles").select("id,email").in("id", userIds.slice(i, i + 300));
    emails.push(...((data ?? []) as { id: string; email: string | null }[]));
  }
  const skip = new Set(emails.filter((p) => isOwnerEmail(p.email) || /^owner-test-.*@unspool\.cc$/i.test(p.email ?? "")).map((p) => p.id));
  const docs = docRows.filter((d) => !d.user_id || !skip.has(d.user_id));

  const timings: Row[] = [];
  const ids = docs.map((d) => d.id);
  for (let i = 0; i < ids.length; i += 150) {
    const { data } = await db
      .from("pipeline_timings")
      .select("document_id,stage,ms,note")
      .in("document_id", ids.slice(i, i + 150))
      .in("stage", ["playable", ...STEPS.map(([s]) => s)])
      .order("created_at", { ascending: true })
      .limit(5000);
    timings.push(...((data ?? []) as Row[]));
  }
  const byDoc = new Map<string, Row[]>();
  for (const t of timings) byDoc.set(t.document_id, [...(byDoc.get(t.document_id) ?? []), t]);

  const uploads = docs.map((d) => {
    const rows = byDoc.get(d.id) ?? [];
    const playable = rows.find((r) => r.stage === "playable" && /reel=1\b/.test(r.note ?? "")) ?? rows.find((r) => r.stage === "playable");
    const steps: { name: string; ms: number }[] = [];
    for (const [stage, name] of STEPS) {
      const r = rows.find((x) => x.stage === stage);
      if (r && r.ms > 0 && !steps.some((s) => s.name === name)) steps.push({ name, ms: r.ms });
    }
    const ms = playable && playable.ms > 0 ? playable.ms : null;
    return {
      at: d.created_at,
      kind: kindOf(d),
      pages: d.page_count,
      ms,
      outlier: ms !== null && ms > OUTLIER_MS,
      // Turned down (a typed topic too vague to research, a file that can't be read: the person was told what to do and
      // got the credit back) is the person's input, not the pipeline failing: counted apart, as on the AI card.
      state: ms !== null ? "playable" : d.status === "failed" ? (rejectedInput(d.error, d.error_detail) ? "turned down" : "failed") : now - Date.parse(d.created_at) < 3 * 60_000 ? "making" : "no reel",
      quick: rows.some((r) => r.stage === "one_shot_header"),
      steps,
    };
  });
  type Upload = (typeof uploads)[number];
  const inRange = (u: Upload) => Date.parse(u.at) >= from;
  const cur = uploads.filter(inRange);
  const prev = uploads.filter((u) => !inRange(u) && Date.parse(u.at) >= prevFrom);
  const good = (list: Upload[]) => list.filter((u) => u.ms !== null && !u.outlier).map((u) => u.ms as number);

  // The chart: by hour over a day, else by day (UTC days, as stored).
  const series: { label: string; start: string; count: number; mean: number | null; median: number | null }[] = [];
  const buckets = range === 1 ? 24 : range;
  const size = range === 1 ? 3600e3 : 864e5;
  const end = range === 1 ? Math.floor(now / size) * size + size : Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate()) + size;
  for (let i = buckets; i >= 1; i--) {
    const s = end - i * size;
    const xs = good(cur.filter((u) => Date.parse(u.at) >= s && Date.parse(u.at) < s + size));
    series.push({ label: new Date(s).toISOString(), start: new Date(s).toISOString(), count: xs.length, mean: mean(xs), median: pctile(xs, 0.5) });
  }

  const kinds = [...new Set(cur.map((u) => u.kind))]
    .map((kind) => ({ kind, ...summary(good(cur.filter((u) => u.kind === kind))), failed: cur.filter((u) => u.kind === kind && u.state === "failed").length, turnedDown: cur.filter((u) => u.kind === kind && u.state === "turned down").length }))
    .filter((k) => k.count > 0 || k.failed > 0 || k.turnedDown > 0)
    .sort((a, b) => b.count - a.count);
  // Where the time goes: each step's average over the window (uploads that ran it, outliers left out).
  const stepAvg = STEPS.map(([, name]) => name)
    .filter((n, i, all) => all.indexOf(n) === i)
    .map((name) => {
      const xs = cur.filter((u) => !u.outlier).flatMap((u) => u.steps.filter((s) => s.name === name).map((s) => s.ms));
      return { name, count: xs.length, mean: mean(xs), median: pctile(xs, 0.5) };
    })
    .filter((s) => s.count > 0);
  const paths = [
    { path: "quick (reel 1 written straight away)", ...summary(good(cur.filter((u) => u.quick))) },
    { path: "plan first", ...summary(good(cur.filter((u) => !u.quick))) },
  ].filter((p) => p.count > 0);

  return json({
    range,
    target: TARGET_MS,
    outlierMs: OUTLIER_MS,
    now: summary(good(cur)),
    before: summary(good(prev)),
    uploads: cur.length,
    failed: cur.filter((u) => u.state === "failed").length,
    turnedDown: cur.filter((u) => u.state === "turned down").length,
    noReel: cur.filter((u) => u.state === "no reel").length,
    outliers: cur.filter((u) => u.outlier).map((u) => ({ at: u.at, kind: u.kind, ms: u.ms })),
    last: uploads[0] ?? null,
    recent: cur.slice(0, 40),
    series,
    kinds,
    steps: stepAvg,
    paths,
  });
}
