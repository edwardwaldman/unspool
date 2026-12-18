// The failure card's Try again, the signed-out loading card, notifications and Stop, offline: the database and the
// browser's push APIs are stand-ins, so nothing real is called. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/retry-card-test.mts
// Checks:
// - buildSpool marks a document that failed for good with nothing planned (noRetry) and a reel out of attempts
//   (outOfTries), so the card stops offering a Try again the retry route would refuse;
// - failureView: the card's text and buttons for each failure (a stopped reel says so, not "Something went wrong.");
// - retryRefusal: the route's reason is what the person is told when it refuses;
// - itemsFor: feed slot keys carry the document, so a second document in the same tab gets its own loading hold;
// - subscribeDevice: a subscription the server refused (signed out: 401) is undone, so the app doesn't report
//   notifications as on; resyncDevice saves an existing one for a signed-in account, once, without a welcome push;
// - the stop route leaves a reel being edited alone.
import { register } from "node:module";
import { mock } from "node:test";

// Request-only Next.js helpers (never called here) and next/server's NextResponse.json (the stop route answers with it):
// stand-ins, registered after (so ahead of) the shared test hooks.
const NEXT_HEADERS = "export const cookies = async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }); export const headers = async () => new Headers();";
const NEXT_SERVER = "export class NextResponse extends Response { static json(body, init) { return new Response(JSON.stringify(body), { ...init, headers: { 'content-type': 'application/json', ...(init && init.headers) } }); } } export function after(cb) { (globalThis.__afterCallbacks ??= []).push(cb); }";
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

// ---------------------------------------------------------------------------------------------------------------------
// The database (documents and reels) and the push routes.
// ---------------------------------------------------------------------------------------------------------------------
type Row = Record<string, unknown>;
let reelRows: Row[] = [];
const reelPatches: { query: string; body: Row }[] = [];
const pushPosts: Row[] = [];
let pushStatus = 401;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(raw, "https://app.test");
  const method = (init?.method ?? "GET").toUpperCase();
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  if (url.host === "app.test") {
    if (url.pathname === "/api/push/key") return json({ key: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U" });
    if (url.pathname === "/api/push/subscribe") {
      pushPosts.push(body);
      return pushStatus === 200 ? json({ ok: true }) : json({ error: "Sign in first.", code: "auth" }, pushStatus);
    }
  }
  if (url.host !== "supabase.test") return new Response("not here", { status: 404 });
  if (url.pathname === "/rest/v1/reels") {
    if (method === "PATCH") {
      reelPatches.push({ query: url.search, body });
      return json([]);
    }
    return json(reelRows);
  }
  if (url.pathname.startsWith("/storage/v1/")) return json([]);
  return json([]);
}) as typeof fetch;

// ---------------------------------------------------------------------------------------------------------------------
// buildSpool: noRetry and outOfTries
// ---------------------------------------------------------------------------------------------------------------------
const { buildSpool } = await import("../src/lib/spool.ts");
const { LIMITS } = await import("../src/lib/config.ts");
const viewer = { userId: "user-1", profile: null, signedIn: true } as never;
const baseDoc = { id: "doc-1", user_id: "user-1", anon_token: null, ip_hash: "ip", file_name: "photo.jpg", file_path: "user-1/photo.jpg", file_type: "jpg", file_size: 1, page_count: 1, word_count: 0, truncated: false, title: null, reel_count: null, doc_type: null, sensitive: false, error: null, unlocked: false, credit_reels: 0, free_unlocked_at: null, priority: false, long_reels: false, watermark: true, test_mode: false, queued: false, no_retry: false, process_attempts: 1, created_at: new Date(Date.now() - 3600e3).toISOString(), updated_at: new Date().toISOString() };
{
  reelRows = [];
  const s = await buildSpool({ ...baseDoc, status: "failed", error: "We couldn't read enough in this photo.", no_retry: true } as never, viewer);
  check(s.noRetry === true, "a document that failed for good with nothing planned is marked noRetry");
  const t = await buildSpool({ ...baseDoc, status: "failed", error: "Our reel writer hit a hiccup. Tap retry.", no_retry: false } as never, viewer);
  check(!t.noRetry, "...a document that can be retried is not");
}
{
  const reel = (index: number, attempts: number, status: string, error: string | null) => ({ id: `r${index}`, index, title: `Reel ${index}`, hook: "", status, error, attempts, script_json: null, audio_paths: null, started_at: null, video_path: null, video_meta: null });
  reelRows = [reel(1, LIMITS.maxReelAttempts, "failed", "Unspool was too busy right then. Tap retry in a minute."), reel(2, 1, "failed", "Stopped. Tap retry to make it.")];
  const s = await buildSpool({ ...baseDoc, status: "ready", unlocked: true, reel_count: 2, credit_reels: 2 } as never, viewer);
  check(s.reels[0].outOfTries === true && !s.reels[1].outOfTries, "a reel out of attempts is marked outOfTries, one with attempts left is not");
}

// ---------------------------------------------------------------------------------------------------------------------
// failureView and retryRefusal
// ---------------------------------------------------------------------------------------------------------------------
const { failureView, OUT_OF_TRIES } = await import("../src/components/reel/failure-view.ts");
const spool = (over: Row = {}) => ({ id: "doc-1", fileName: "x.pdf", fileType: "pdf", title: null, docType: null, sensitive: false, status: "ready", error: null, unlocked: true, totalReels: 2, freeReels: 2, nextFreeUnlockAt: null, pageCount: 1, wordCount: 1, truncated: false, createdAt: "", reels: [], ...over }) as never;
const r = (over: Row) => ({ id: "r1", index: 1, title: "T", hook: "", status: "failed", locked: false, error: null, ...over });
{
  const v = failureView(spool({ status: "failed", error: "We couldn't read enough in this photo.", noRetry: true }), null, 1, false);
  check(v.final && v.text === "We couldn't read enough in this photo." && v.upload === "Upload a different file", "unreadable for good: no Try again, 'Upload a different file', the real reason");
}
{
  const v = failureView(spool({ reels: [r({ error: "Stopped. Tap retry to make it." })] }), null, 1, true);
  check(!v.final && v.stopped && v.text === "Stopped. Tap retry to make it.", `a stopped reel says so (was "Something went wrong."): "${v.text}"`);
}
{
  const v = failureView(spool({ reels: [r({ error: "Unspool was too busy right then. Tap retry in a minute.", outOfTries: true })] }), null, 1, true);
  check(v.final && v.text === OUT_OF_TRIES && v.upload === "Upload it again", "a reel out of tries: no Try again, and its text doesn't say 'Tap retry'");
}
{
  const v = failureView(spool({ reels: [r({ error: "Our reel writer hit a hiccup. Tap retry." })] }), null, 1, true);
  check(!v.final && v.text === "Our reel writer hit a hiccup. Tap retry.", "a reel with attempts left: Try again, with its own error");
}
{
  const v = failureView(spool({ status: "failed", error: "The upload didn't finish. Please upload the file again.", noRetry: true }), { phase: "error", error: "Upload failed. Check your connection." }, 1, false);
  check(!v.final && v.text === "Upload failed. Check your connection.", "the browser still has the file (its upload failed): Try again sends it again");
}
{
  const v = failureView(spool({ status: "failed", error: "Something went wrong while unspooling. Tap retry." }), null, 1, false);
  check(!v.final && v.text.startsWith("Something went wrong while unspooling"), "a document failure that can be retried: Try again");
}
const { itemsFor, retryRefusal } = await import("../src/components/spool/feed-items.ts");
check((await retryRefusal(json({ error: "This file can't be made into reels. Try uploading a different file.", code: "retry_limit" }, 409))) === "This file can't be made into reels. Try uploading a different file.", "409: the route's reason is shown");
check((await retryRefusal(json({ error: "That reel is still finishing up. Try again in a few minutes.", code: "slow_down" }, 429))) === "That reel is still finishing up. Try again in a few minutes.", "429 after Stop: the route's reason is shown");
check(/try again/i.test(await retryRefusal(new Response("<html>bad gateway</html>", { status: 502 }))), "a reply with no reason still says something");
check(/connection/i.test(await retryRefusal(null)), "no reply at all: says to check the connection");
{
  const x0 = itemsFor(null, "doc-x")[0].key;
  const x1 = itemsFor(spool({ id: "doc-x", reels: [r({ status: "pending" }), r({ id: "r2", index: 2, status: "pending" })] }), "doc-x")[0].key;
  const y0 = itemsFor(null, "doc-y")[0].key;
  check(x0 === x1, `reel 1's slot keeps its key when the plan arrives (${x0})`);
  check(x0 !== y0, `a second document's reel 1 slot has its own key (${y0}), so its own loading hold and step clock`);
}

// ---------------------------------------------------------------------------------------------------------------------
// subscribeDevice / resyncDevice with stand-ins for the browser's push APIs
// ---------------------------------------------------------------------------------------------------------------------
type Sub = { endpoint: string; unsubscribed: boolean; toJSON: () => unknown; unsubscribe: () => Promise<boolean> };
let current: Sub | null = null;
const makeSub = (): Sub => {
  const s: Sub = { endpoint: "https://fcm.googleapis.com/fcm/send/test-endpoint", unsubscribed: false, toJSON: () => ({ endpoint: s.endpoint, keys: { p256dh: "p", auth: "a" } }), unsubscribe: async () => ((s.unsubscribed = true), (current = null), true) };
  return s;
};
const pushManager = { getSubscription: async () => current, subscribe: async () => (current = makeSub()) };
const reg = { pushManager };
const store = new Map<string, string>();
// Node has a navigator of its own (a getter): replaced for this test.
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { serviceWorker: { register: async () => reg, ready: Promise.resolve(reg), getRegistration: async () => reg } } });
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
const { subscribeDevice, resyncDevice } = await import("../src/components/push/push-device.ts");
{
  current = null;
  pushStatus = 401;
  pushPosts.length = 0;
  const err = await subscribeDevice();
  check(pushPosts.length === 1 && Boolean(err) && /sign in/i.test(err!), `signed out: the server refuses (401) and the person is told to sign in ("${err}")`);
  check(current === null, "...and the browser subscription is undone (the app read 'on' from it for good)");
}
{
  current = null;
  pushStatus = 200;
  pushPosts.length = 0;
  const err = await subscribeDevice();
  check(err === null && current !== null && pushPosts.length === 1 && !(pushPosts[0] as Row).resync, "signed in: saved, the subscription kept (with the welcome notification)");
}
{
  // On in this browser (subscribed earlier) and now signed in: saved once for the account, no welcome push.
  pushPosts.length = 0;
  store.clear();
  await resyncDevice("user-1");
  await resyncDevice("user-1");
  check(pushPosts.length === 1 && (pushPosts[0] as Row).resync === true, `an existing subscription is saved for the signed-in account once, marked resync (${pushPosts.length} sent)`);
  await resyncDevice("user-2");
  check(pushPosts.length === 2, "...and again for a different account on the same device");
}

// ---------------------------------------------------------------------------------------------------------------------
// The stop route leaves an edit alone
// ---------------------------------------------------------------------------------------------------------------------
const viewerUrl = new URL("../src/lib/viewer.ts", import.meta.url).href;
const realViewer = await import(viewerUrl);
mock.module(viewerUrl, { namedExports: { ...realViewer, getViewer: async () => ({ userId: "user-1", profile: null }) } });
const accessUrl = new URL("../src/lib/access.ts", import.meta.url).href;
const realAccess = await import(accessUrl);
mock.module(accessUrl, { namedExports: { ...realAccess, loadDocument: async () => ({ ...baseDoc, status: "scripting", unlocked: true }) } });
const pipelineUrl = new URL("../src/lib/pipeline.ts", import.meta.url).href;
const realPipeline = await import(pipelineUrl);
mock.module(pipelineUrl, { namedExports: { ...realPipeline, settleDocument: async () => true } });
{
  reelPatches.length = 0;
  const { POST } = await import("../src/app/api/documents/[id]/stop/route.ts");
  const res = await POST(new Request("https://app.test/api/documents/doc-1/stop", { method: "POST" }), { params: Promise.resolve({ id: "doc-1" }) } as never);
  const q = decodeURIComponent(reelPatches[0]?.query ?? "");
  check(res.status === 200 && /status=in\.\(pending,generating\)/.test(q), `stop marks the reels being made as stopped (${q})`);
  check(/edit_request=is\.null/.test(q), "...but not a reel being edited (its paid edit carries on)");
}

console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);
