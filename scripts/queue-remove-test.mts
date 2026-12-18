// The queue's Remove button (DELETE /api/documents/:id?queued=1) against stand-ins for the database helpers. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/queue-remove-test.mts
// A Studio that hadn't caught up (the upload started from another tab or device meanwhile) showed it as still queued,
// and its Remove deleted a document that was being made. Now the queue's Remove only deletes an upload still queued;
// the Studio's Delete (no ?queued=1) is unchanged.
import { mock } from "node:test";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://example.invalid";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "test-anon-key";

let status = "queued";
const deleted: string[] = [];
const here = (p: string) => new URL(p, import.meta.url).href;
const reply = (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), { ...init, headers: { "Content-Type": "application/json" } });
mock.module(here("../src/lib/http.ts"), {
  namedExports: {
    error: (s: number, message: string, extra?: Record<string, unknown>) => reply({ error: message, ...extra }, { status: s }),
    json: (body: unknown) => reply(body),
    notConfigured: () => reply({ error: "not configured" }, { status: 503 }),
  },
});
mock.module(here("../src/lib/viewer.ts"), { namedExports: { getViewer: async () => ({ userId: "u1" }) } });
mock.module(here("../src/lib/access.ts"), { namedExports: { loadDocument: async (id: string) => ({ id, status, file_path: `${id}/notes.pdf` }) } });
mock.module(here("../src/lib/spool.ts"), {
  namedExports: {
    buildSpool: async () => ({}),
    deleteDocument: async (doc: { id: string }) => void deleted.push(doc.id),
    // The route also imports spoolVersion (qa/polling-perf); DELETE never calls it.
    spoolVersion: () => "v0",
  },
});
mock.module(here("../src/lib/credits.ts"), { namedExports: { viewerDTO: async () => ({}) } });

const { DELETE } = await import("../src/app/api/documents/[id]/route.ts");
const call = async (id: string, query: string) => {
  const res = await DELETE(new Request(`https://www.unspool.cc/api/documents/${id}${query}`, { method: "DELETE" }), { params: Promise.resolve({ id }) } as never);
  return { status: res.status, body: (await res.json()) as { ok?: boolean; error?: string; code?: string } };
};

status = "queued";
const a = await call("doc-a", "?queued=1");
check(a.status === 200 && deleted.includes("doc-a"), `a queued upload: removed (${a.status})`);

status = "planning";
const b = await call("doc-b", "?queued=1");
check(b.status === 409 && b.body.code === "not_queued" && !deleted.includes("doc-b"), `one being made meanwhile: not removed (${b.status} ${b.body.error})`);

status = "ready";
const c = await call("doc-c", "?queued=1");
check(c.status === 409 && !deleted.includes("doc-c"), `one already made: not removed by the queue's Remove (${c.status})`);

const d = await call("doc-d", "");
check(d.status === 200 && deleted.includes("doc-d"), `the Studio's Delete (no ?queued=1) still deletes a made spool (${d.status})`);

console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
