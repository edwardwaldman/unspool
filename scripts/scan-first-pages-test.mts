// Pipeline flag scan_first_pages, offline: the reading call, the writer, the planner, the content check and the credits
// are stand-ins, and the database and file storage answer from this file (anything else on the network gets a 404), so
// nothing real is called or charged. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/scan-first-pages-test.mts
// Checks, on made-up blank "scanned" pages (no text layer; each page's width says which page it is):
// - extractDocument: a long scan's opening pages are one read, handed on before the rest is read; the rest is read in
//   parts at the same time; every page is read exactly once and the text keeps page order; the flag off, a short scan
//   and a scan over the plan's page limit are read (or refused) as before; a part that fails once is read again.
// - processDocument: reel 1's writer starts from the opening pages (told they are the opening of a longer document)
//   while the rest is still being read; the plan for the other reels is made from the whole text, keeping reel 1; on a
//   free account with early_reel_one "quick", reel 1 is saved before the rest of the file is read.
import { register } from "node:module";
import { mock } from "node:test";
import { PDFDocument, rgb } from "pdf-lib";

// Request-only Next.js helpers some of the pipeline's modules import (never called here): stubbed.
const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }); export const headers = async () => new Headers();";
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
delete process.env.ANTHROPIC_API_KEY;
delete process.env.ELEVENLABS_API_KEY;
delete process.env.OPENAI_API_KEY;

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A scan with no text layer: page n is 300 + n points wide, so a reader stand-in can tell which pages it was sent. */
async function scan(pages: number): Promise<Buffer> {
  const doc = await PDFDocument.create();
  for (let n = 1; n <= pages; n++) {
    const page = doc.addPage([300 + n, 400]);
    page.drawRectangle({ x: 20, y: 20, width: 100, height: 50, color: rgb(0.2, 0.2, 0.2) });
  }
  return Buffer.from(await doc.save());
}
const pagesOf = async (base64: string) => (await PDFDocument.load(Buffer.from(base64, "base64"))).getPages().map((p) => Math.round(p.getWidth()) - 300);
const pageText = (n: number) => `Page ${n} heading. ` + Array.from({ length: 60 }, (_, i) => `w${n}x${i}`).join(" ");

/** The reading call's stand-in: what it was sent, when, and how many reads were running at once. */
type Read = { pages: number[]; at: number; done?: number };
const reads: Read[] = [];
let running = 0;
let mostAtOnce = 0;
let failNext = 0;
let openingMs = 30;
let restMs = 250;
const transcribe = async (file: { kind: string; data: string; pages?: number }, opts: { report?: (r: unknown) => void } = {}) => {
  const pages = file.kind === "pdf" ? await pagesOf(file.data) : [1];
  const r: Read = { pages, at: Date.now() };
  reads.push(r);
  running++;
  mostAtOnce = Math.max(mostAtOnce, running);
  try {
    await sleep(pages[0] === 1 ? openingMs : restMs);
    if (failNext > 0) {
      failNext--;
      throw new Error("overloaded");
    }
    opts.report?.({ model: "reader", tries: 1, ms: Date.now() - r.at, ok: true, input_tokens: 0, output_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0 });
    return pages.map(pageText).join("\n\n");
  } finally {
    running--;
    r.done = Date.now();
  }
};
const reset = () => {
  reads.length = 0;
  running = 0;
  mostAtOnce = 0;
  failNext = 0;
};

// ---------------------------------------------------------------------------------------------------------------------
// The writer, planner, content check and credits: stand-ins (installed before the pipeline is loaded).
// ---------------------------------------------------------------------------------------------------------------------
const claudeUrl = new URL("../src/lib/claude.ts", import.meta.url).href;
const realClaude = await import(claudeUrl);
type Call = { at: number; text: string; oneShot: boolean; keep?: { first: { title: string } } };
const writes: Call[] = [];
const plans: Call[] = [];
mock.module(claudeUrl, {
  namedExports: {
    ...realClaude,
    transcribeWithClaude: transcribe,
    checkContent: async () => ({ ok: true }),
    writeReelScript: async (input: { text: string; oneShot?: { onHeader: (h: unknown) => void }; signal?: AbortSignal }) => {
      writes.push({ at: Date.now(), text: input.text, oneShot: Boolean(input.oneShot) });
      await sleep(10);
      input.oneShot?.onHeader({ language: "English", title: "Opening notes", doc_type: "study", sensitive: false, reel: { title: "THE OPENING", hook: "Here is how it starts.", section: "Pages 1-3" }, next: { title: "WHAT FOLLOWS", hook: "Then this happens.", section: "Page 3" } });
      await sleep(20);
      return { index: 1, title: "THE OPENING", headline: "THE OPENING", beats: [], quiz: null, outro: "" };
    },
    planSpool: async (_name: string, text: string, opts: { keep?: Call["keep"] & { next?: { title: string; hook: string }; language: string } } = {}) => {
      plans.push({ at: Date.now(), text, oneShot: false, keep: opts.keep });
      await sleep(10);
      const k = opts.keep;
      return {
        language: "English",
        title: "A long scan",
        doc_type: "study",
        sensitive: false,
        reels: [1, 2, 3, 4, 5].map((index) => ({ index, title: index === 1 && k ? k.first.title : index === 2 && k?.next ? k.next.title : `REEL ${index}`, hook: `Hook ${index}.`, section: `part ${index}` })),
      };
    },
  },
});
const modUrl = new URL("../src/lib/moderation.ts", import.meta.url).href;
const realMod = await import(modUrl);
mock.module(modUrl, { namedExports: { ...realMod, enforceContentRules: async () => undefined } });
let tier: "free" | "plus" = "plus";
const fundCalls: { at: number; count: number }[] = [];
const creditsUrl = new URL("../src/lib/credits.ts", import.meta.url).href;
const realCredits = await import(creditsUrl);
mock.module(creditsUrl, {
  namedExports: {
    ...realCredits,
    ownerEntitlement: async () => ({ tier, trialing: false, trialEndsAt: null, subject: "u:test", allowance: 0, periodStart: "", resetsAt: "" }),
    topupBalance: async () => 0,
    // Nothing paid for: each run stops once it would make reel 1, so only the reading, writing and planning are tested.
    fundPlannedDocument: async (_id: string, _ent: unknown, count: number) => {
      fundCalls.push({ at: Date.now(), count });
      return 0;
    },
  },
});

// ---------------------------------------------------------------------------------------------------------------------
// The database and file storage.
// ---------------------------------------------------------------------------------------------------------------------
let flags: Record<string, unknown> = {};
let file = Buffer.alloc(0);
const reelInserts: { at: number; indexes: number[] }[] = [];
const docUpdates: { at: number; body: Record<string, unknown> }[] = [];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const docRow = { id: "doc-1", user_id: "user-1", ip_hash: "ip", file_name: "scan.pdf", file_path: "user-1/scan.pdf", unlocked: false, test_mode: false, process_attempts: 0, created_at: new Date().toISOString() };
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  const headers = new Headers(init?.headers);
  const one = (headers.get("accept") ?? "").includes("vnd.pgrst.object");
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  if (url.host !== "supabase.test") return new Response("not here", { status: 404 });
  if (url.pathname.startsWith("/storage/v1/object/")) return new Response(new Uint8Array(file), { status: 200, headers: { "Content-Type": "application/pdf" } });
  if (url.pathname === "/rest/v1/app_settings") return json(one ? { pipeline_flags: flags } : [{ pipeline_flags: flags }]);
  if (url.pathname === "/rest/v1/documents") {
    if (method === "PATCH") docUpdates.push({ at: Date.now(), body });
    return json(one ? { ...docRow } : [{ ...docRow }]);
  }
  if (url.pathname === "/rest/v1/reels" && method === "POST") {
    const rows = (Array.isArray(body) ? body : [body]) as { index: number }[];
    reelInserts.push({ at: Date.now(), indexes: rows.map((r) => r.index) });
    return json(rows.map((r) => ({ id: `reel-${r.index}`, index: r.index })), 201);
  }
  return json(one ? null : []);
}) as typeof fetch;

// Timings as logged (console.info), with when they were logged.
const timings: { at: number; stage: string; line: string }[] = [];
const info = console.info;
console.info = (...args: unknown[]) => {
  const line = args.map(String).join(" ");
  const m = /\[pipeline\] timing (\w+)=/.exec(line);
  if (m) timings.push({ at: Date.now(), stage: m[1], line });
  else info(...args);
};
console.warn = () => undefined;

const { extractDocument } = await import("../src/lib/extract.ts");
const pipeline = await import("../src/lib/pipeline.ts");

// ---------------------------------------------------------------------------------------------------------------------
// extractDocument
// ---------------------------------------------------------------------------------------------------------------------
{
  reset();
  const buf = await scan(20);
  let first: { text: string; pages: number; pageCount: number; at: number } | null = null;
  let done: { pages: number; parts: number } | null = null;
  const t0 = Date.now();
  const out = await extractDocument(buf, "scan.pdf", {
    maxPages: 60,
    transcribe: transcribe as never,
    scanFirst: { pages: 3, chunkPages: 8, onFirst: (f) => (first = { ...f, at: Date.now() }), onDone: (d) => (done = d) },
  });
  const end = Date.now();
  const f = first as { text: string; pages: number; pageCount: number; at: number } | null;
  check(Boolean(f) && f!.pages === 3 && f!.pageCount === 20, "the opening 3 pages of a 20-page scan are handed on");
  check(Boolean(f) && /Page 1 heading/.test(f!.text) && /Page 3 heading/.test(f!.text) && !/Page 4 heading/.test(f!.text), "...with just those pages' text");
  check(Boolean(f) && f!.at - t0 < 200 && end - f!.at >= 150, `...well before the rest is read (opening ${f ? f.at - t0 : "?"} ms, all ${end - t0} ms)`);
  check(JSON.stringify(reads.map((r) => r.pages).sort((a, b) => a[0] - b[0])) === JSON.stringify([[1, 2, 3], [4, 5, 6, 7, 8, 9, 10, 11], [12, 13, 14, 15, 16, 17, 18, 19], [20]]), "read in parts: pages 1-3, 4-11, 12-19, 20");
  check(mostAtOnce === 4, `the parts are read at the same time (${mostAtOnce} at once)`);
  const order = [...out.text.matchAll(/Page (\d+) heading/g)].map((m) => Number(m[1]));
  check(JSON.stringify(order) === JSON.stringify(Array.from({ length: 20 }, (_, i) => i + 1)), "the whole text has every page once, in order");
  check(out.method === "ocr" && out.pageCount === 20, "read as a scan (ocr), 20 pages");
  const d = done as { pages: number; parts: number } | null;
  check(d?.pages === 17 && d?.parts === 3, "onDone: 17 pages after the opening ones, in 3 parts");
}
{
  reset();
  const out = await extractDocument(await scan(20), "scan.pdf", { maxPages: 60, transcribe: transcribe as never });
  check(reads.length === 1 && reads[0].pages.length === 20 && /Page 20 heading/.test(out.text), "flag off: the scan is read whole, in one read, as before");
}
{
  reset();
  let called = false;
  await extractDocument(await scan(3), "scan.pdf", { maxPages: 60, transcribe: transcribe as never, scanFirst: { pages: 3, onFirst: () => (called = true) } });
  check(reads.length === 1 && reads[0].pages.length === 3 && !called, "a 3-page scan is read whole (nothing to split)");
}
{
  reset();
  const err = await extractDocument(await scan(25), "scan.pdf", { maxPages: 20, transcribe: transcribe as never, scanFirst: { pages: 3, onFirst: () => undefined } }).catch((e: Error) => e);
  check(err instanceof Error && /up to 20 pages/.test(err.message) && reads.length === 0, "a scan over the plan's page limit is refused as before, nothing read");
}
{
  reset();
  failNext = 1;
  restMs = 20;
  const out = await extractDocument(await scan(12), "scan.pdf", { maxPages: 60, transcribe: transcribe as never, scanFirst: { pages: 3, onFirst: () => undefined } });
  check(/Page 12 heading/.test(out.text) && reads.length === 4, "a part that fails once (quickly) is read again");
  reset();
  failNext = 10;
  const err = await extractDocument(await scan(12), "scan.pdf", { maxPages: 60, transcribe: transcribe as never, scanFirst: { pages: 3, onFirst: () => undefined } }).catch((e: Error) => e);
  check(err instanceof Error && /overloaded/.test(err.message), "a part that keeps failing fails the read, as a failed whole read did");
  restMs = 250;
}

// ---------------------------------------------------------------------------------------------------------------------
// processDocument
// ---------------------------------------------------------------------------------------------------------------------
const baseFlags = { scan_first_pages: true, one_shot_reel_one: true, early_reel_one_files: true, content_check_alongside: true, quick_draft_loose_fit: true, inline_process_start: true };
async function run(name: string, f: Record<string, unknown>, t: "free" | "plus", pages: number) {
  reset();
  writes.length = 0;
  plans.length = 0;
  reelInserts.length = 0;
  docUpdates.length = 0;
  fundCalls.length = 0;
  timings.length = 0;
  flags = f;
  tier = t;
  file = await scan(pages);
  // A fresh flag read for each run (the cache keeps them 30 s).
  await sleep(0);
  const t0 = Date.now();
  await pipeline.processDocument(`doc-${name}`);
  return { t0, end: Date.now() };
}

// The flags are cached for 30 s per instance: the runs below share one set, so it's set once.
{
  restMs = 400;
  openingMs = 30;
  const { t0 } = await run("paid", baseFlags, "plus", 30);
  const lastRead = Math.max(...reads.map((r) => r.done ?? 0));
  const reel1 = writes[0];
  check(Boolean(reel1) && reel1.at < lastRead, `paid: reel 1's writer starts before the rest is read (${reel1 ? reel1.at - t0 : "?"} ms vs ${lastRead - t0} ms)`);
  check(Boolean(reel1) && reel1.text.includes("The opening pages (3 of 30)") && /Page 3 heading/.test(reel1.text) && !/Page 4 heading/.test(reel1.text), "paid: reel 1 is written from the opening pages, told they're the opening of a longer document");
  const full = plans.find((p) => /Page 30 heading/.test(p.text));
  check(Boolean(full) && full!.at >= lastRead, "paid: the plan is made from the whole text, once it's read");
  check(Boolean(full) && !full!.text.includes("The opening pages ("), "...without the opening pages' note");
  const order = full ? [...full.text.matchAll(/Page (\d+) heading/g)].map((m) => Number(m[1])) : [];
  check(order.length === 30 && order.every((n, i) => n === i + 1), "...every page once, in order");
  check(full?.keep?.first.title === "THE OPENING", "...keeping reel 1 (the one already written from the opening pages)");
  check(fundCalls.length === 1 && fundCalls[0].count === 5, "paid: paid for once, for the whole plan's reel count");
  const stages = timings.map((x) => x.stage);
  check(stages.includes("extract") && stages.includes("ocr_rest") && stages.indexOf("extract") < stages.indexOf("ocr_rest"), "timings: extract (opening pages) logged before ocr_rest (the whole text)");
  check(stages.filter((s) => s === "extract").length === 1, "timings: extract logged once");
  check(stages.filter((s) => s === "call_ocr").length === 1 && stages.filter((s) => s === "call_ocr_rest").length === 4, "timings: one call_ocr (opening pages) and one call_ocr_rest per later part");
  check(reads.reduce((n, r) => n + r.pages.length, 0) === 30, "every page read once (no page paid for twice)");
}
await sleep(31_000);
{
  const { t0 } = await run("free", { ...baseFlags, early_reel_one: "quick" }, "free", 18);
  const lastRead = Math.max(...reads.map((r) => r.done ?? 0));
  const early = timings.find((x) => x.stage === "early_commit");
  check(Boolean(early) && early!.at < lastRead && /from=quick/.test(early!.line), `free: reel 1 saved from the opening pages before the rest is read (${early ? early.at - t0 : "?"} ms vs ${lastRead - t0} ms)`);
  check(reelInserts[0]?.indexes.join(",") === "1,2" && reelInserts[0].at < lastRead, "free: reels 1 and 2 saved early");
  const early1 = docUpdates.find((u) => typeof u.body?.extracted_text === "string");
  check(Boolean(early1) && String(early1!.body.extracted_text).includes("The opening pages (3 of 18)"), "free: the opening pages stand as the text until the whole text is saved");
  const fullSave = docUpdates.find((u) => typeof u.body?.extracted_text === "string" && /Page 18 heading/.test(String(u.body.extracted_text)));
  check(Boolean(fullSave), "free: the whole text is saved for the later reels");
  const full = plans.find((p) => /Page 18 heading/.test(p.text));
  check(Boolean(full) && full!.keep?.first.title === "THE OPENING", "free: the rest of the plan is made from the whole text, keeping reel 1");
  check(reelInserts.some((r) => r.indexes.join(",") === "3,4,5" || r.indexes.join(",") === "2,3,4,5"), "free: the rest of the plan joins reels 1 and 2");
}
await sleep(31_000);
{
  await run("off", { ...baseFlags, scan_first_pages: false }, "plus", 12);
  check(reads.length === 1 && reads[0].pages.length === 12, "flag off: one read of the whole scan");
  check(writes.every((w) => !w.text.includes("The opening pages (")), "flag off: no opening-pages reel 1");
}

console.info = info;
console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
