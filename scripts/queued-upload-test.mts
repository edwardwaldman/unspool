// A queued upload (free account past its free document: no feed opens) whose sending hiccups, offline: the storage client
// and the app's routes are stand-ins, and the browser is a minimal window. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/queued-upload-test.mts
// It used to be reported failed ("Upload failed. Check your connection") while the quiet retry sent it anyway, so
// picking the file again made a second queued copy. Now:
// A. a blip, then the quiet retry goes through: reported queued (not failed), the file sent once more and started once;
// B. the file went up but the start failed: reported queued (the server queues it), the file not sent again;
// C. still failing after the quiet retry: reported failed, and nothing carries on in the background afterwards;
// D. an upload with its own feed (not queued): the failure is still returned for the feed to show, as before;
// E. it fails while the phone is away (locked, another app): the answer waits until they're back and the retry has run.
import { mock } from "node:test";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// ---- The browser: on screen and online; timers run 50 times faster.
const listeners = new Map<string, Set<() => void>>();
const target = {
  addEventListener: (t: string, fn: () => void) => void (listeners.get(t) ?? listeners.set(t, new Set()).get(t)!).add(fn),
  removeEventListener: (t: string, fn: () => void) => void listeners.get(t)?.delete(fn),
};
const fire = (t: string) => [...(listeners.get(t) ?? [])].forEach((fn) => fn());
const doc = { ...target, hidden: false };
Object.assign(globalThis, {
  window: { ...target, setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms / 50), clearTimeout },
  document: doc,
});
Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---- The storage upload and the routes, scripted per scenario.
let uploadAnswers: ("ok" | "fail")[] = [];
let startAnswers: number[] = [];
let queued = true;
/** Sends and starts per document (a background retry of an earlier scenario mustn't count towards a later one). */
const sendsBy = new Map<string, number>();
const startsBy = new Map<string, number>();
const bump = (m: Map<string, number>, id: string) => m.set(id, (m.get(id) ?? 0) + 1);
mock.module(new URL("../src/components/auth/supabase-browser.ts", import.meta.url).href, {
  namedExports: {
    supabaseBrowser: async () => ({
      storage: {
        from: () => ({
          uploadToSignedUrl: async (path: string) => {
            bump(sendsBy, path.split("/")[0]);
            return (uploadAnswers.shift() ?? "ok") === "ok" ? { data: {}, error: null } : { data: null, error: { message: "Failed to fetch" } };
          },
        }),
      },
    }),
  },
});
let n = 0;
globalThis.fetch = (async (url: string) => {
  if (url === "/api/uploads") {
    n++;
    return new Response(JSON.stringify({ documentId: `doc-${n}`, path: `doc-${n}/notes.pdf`, token: "t", ...(queued ? { queued: true } : {}) }), { status: 200 });
  }
  if (url.endsWith("/start")) {
    bump(startsBy, url.split("/")[3]);
    const status = startAnswers.shift() ?? 200;
    return new Response(JSON.stringify(status === 200 ? { ok: true, queued } : { error: "boom" }), { status });
  }
  throw new Error(`unexpected fetch ${url}`);
}) as typeof fetch;

const { startUpload } = await import("../src/components/upload/upload-store.ts");
const pdf = () => new File([new Uint8Array(2048).fill(37)], "notes.pdf", { type: "application/pdf" });
const run = async (uploads: ("ok" | "fail")[], starts: number[], isQueued = true) => {
  uploadAnswers = uploads;
  startAnswers = starts;
  queued = isQueued;
  let opened = false;
  const result = await startUpload(pdf(), () => (opened = true));
  const id = `doc-${n}`;
  return { result, opened, id, uploads: sendsBy.get(id) ?? 0, starts: startsBy.get(id) ?? 0 };
};

// A.
const a = await run(["fail", "ok"], [200]);
check(a.result.queued === true && !a.result.error, `A. a blip, then the quiet retry goes through: reported queued (${JSON.stringify(a.result)})`);
check(a.uploads === 2 && a.starts === 1, `   sent twice, started once (${a.uploads} sends, ${a.starts} starts)`);

// B.
const b = await run(["ok"], [500]);
check(b.result.queued === true && !b.result.error, `B. sent, but the start failed: reported queued (${JSON.stringify(b.result)})`);
check(b.uploads === 1, `   the file wasn't sent again (${b.uploads} send)`);

// C.
const c = await run(["fail", "fail", "ok", "ok"], [200, 200]);
check(c.result.error === "Upload failed." && !c.result.queued, `C. still failing after the quiet retry: reported failed (${JSON.stringify(c.result)})`);
const sendsAtReport = c.uploads;
doc.hidden = true;
fire("visibilitychange");
doc.hidden = false;
fire("visibilitychange");
fire("online");
await sleep(400);
const later = { uploads: sendsBy.get(c.id) ?? 0, starts: startsBy.get(c.id) ?? 0 };
check(later.uploads === sendsAtReport && later.starts === 0, `   nothing carries on afterwards, coming back or online (${later.uploads} sends in all, ${later.starts} starts)`);

// D.
const d = await run(["fail", "ok"], [200], false);
check(d.opened && d.result.error === "Upload failed.", `D. an upload with its own feed: the failure is returned for the feed (${JSON.stringify(d.result)})`);

// E.
doc.hidden = true;
uploadAnswers = ["fail", "ok"];
startAnswers = [200];
queued = true;
let settledE: { error?: string; queued?: boolean } | null = null;
const e = startUpload(pdf(), () => undefined).then((r) => (settledE = r));
await sleep(300);
const idE = `doc-${n}`;
check(settledE === null && (sendsBy.get(idE) ?? 0) === 1, `E. failed while away: no answer yet (${sendsBy.get(idE) ?? 0} send so far, nothing reported)`);
doc.hidden = false;
fire("visibilitychange");
await e;
check((settledE as { queued?: boolean } | null)?.queued === true && sendsBy.get(idE) === 2 && startsBy.get(idE) === 1, `   back on screen: retried and reported queued (${JSON.stringify(settledE)}, ${sendsBy.get(idE)} sends, ${startsBy.get(idE)} start)`);

console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
