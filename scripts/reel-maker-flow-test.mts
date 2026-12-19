// The reel maker's server flow, offline except for the clip itself: the owner check, storage and next/server are
// stand-ins, and the slow steps run the way they do on Vercel, after the request has been answered (after()). Checks
// that a pasted link, a render and the saved edit all finish and are kept on the server with no page waiting on them,
// and that a render whose captions didn't draw is caught. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/reel-maker-flow-test.mts [TikTok link]
import assert from "node:assert/strict";
import { register } from "node:module";
import { mock } from "node:test";

const NEXT_SERVER = `export function after(cb) { (globalThis.__afterCallbacks ??= []).push(cb); }
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";

// in-memory storage, enough of the Supabase client for the reel maker
const files = new Map<string, { body: Buffer; at: string }>();
const toBuf = async (b: unknown) => (Buffer.isBuffer(b) ? b : b instanceof Blob ? Buffer.from(await b.arrayBuffer()) : Buffer.from(String(b)));
const fakeClient = {
  storage: {
    from: (bucket: string) => ({
      upload: async (p: string, body: unknown) => {
        files.set(`${bucket}/${p}`, { body: await toBuf(body), at: new Date().toISOString() });
        return { data: { path: p }, error: null };
      },
      download: async (p: string) => {
        const f = files.get(`${bucket}/${p}`);
        return f ? { data: new Blob([new Uint8Array(f.body)]), error: null } : { data: null, error: { message: "not found" } };
      },
      list: async (prefix: string) => {
        const names = new Map<string, string>();
        for (const [k, v] of files) {
          if (!k.startsWith(`${bucket}/${prefix}/`)) continue;
          const name = k.slice(`${bucket}/${prefix}/`.length).split("/")[0];
          if (!names.has(name) || v.at > names.get(name)!) names.set(name, v.at);
        }
        return { data: [...names].map(([name, created_at]) => ({ name, created_at })).sort((a, b) => b.created_at.localeCompare(a.created_at)), error: null };
      },
      createSignedUrl: async (p: string) => (files.has(`${bucket}/${p}`) ? { data: { signedUrl: `mem://${bucket}/${p}` }, error: null } : { data: null, error: { message: "not found" } }),
      createSignedUploadUrl: async (p: string) => ({ data: { path: p, token: "t" }, error: null }),
    }),
  },
};
mock.module(new URL("../src/lib/supabase/admin.ts", import.meta.url).href, { namedExports: { adminClient: () => fakeClient } });
mock.module(new URL("../src/lib/viewer.ts", import.meta.url).href, { namedExports: { getViewer: async () => ({ isOwner: (globalThis as Record<string, unknown>).__owner !== false, realUserId: "owner-1" }) } });
mock.module(new URL("../src/lib/owner-passkey.ts", import.meta.url).href, { namedExports: { ownerNeedsUnlock: async () => false } });

const { POST } = await import("../src/app/api/owner/reel-maker/route.ts");
const { checkPlate, ffmpeg } = await import("../src/lib/reel-maker/media.ts");
const { writeFile, mkdtemp } = await import("node:fs/promises");
const path = await import("node:path");
const { tmpdir } = await import("node:os");

const post = async (body: Record<string, unknown>) => {
  const res = await POST(new Request("https://www.unspool.cc/api/owner/reel-maker", { method: "POST", body: JSON.stringify(body) }));
  return { status: res.status, body: (await res.json()) as Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
};
/** Runs what after() queued, like Vercel does once the answer has gone out. */
const drain = async () => {
  const g = globalThis as unknown as { __afterCallbacks?: (() => unknown)[] };
  while (g.__afterCallbacks?.length) await g.__afterCallbacks.shift()!();
};

// anyone but the owner: 404
(globalThis as Record<string, unknown>).__owner = false;
assert.equal((await post({ action: "list" })).status, 404);
(globalThis as Record<string, unknown>).__owner = true;
assert.equal((await post({ action: "link", url: "https://evil.example/x" })).status, 400);

// 1. a link answers at once with an id; the clip is fetched after the answer
const link = process.argv[2] ?? "https://www.tiktok.com/t/ZPFyYABs7/";
const started = await post({ action: "link", url: link });
assert.equal(started.status, 200);
const id = started.body.id as string;
let opened = await post({ action: "open", id });
assert.equal(opened.body.project.state, "fetching", "still being fetched right after the answer");
await drain();
opened = await post({ action: "open", id });
assert.equal(opened.body.project.state, "ready", opened.body.project.error);
const clip = opened.body.project.clip;
console.log("ready:", { switchAt: opened.body.project.spec.switchAt, why: clip.switchWhy, plate: opened.body.project.spec.box });

// 2. the edit and chat are kept on the server
const spec = { ...opened.body.project.spec, after: "after:\nPDF → reels with unspool.cc" };
const chat = [{ role: "user", text: "make the after say PDF → reels" }, { role: "assistant", text: "Done." }];
assert.equal((await post({ action: "save", id, spec, chat })).status, 200);
opened = await post({ action: "open", id });
assert.deepEqual(opened.body.project.chat, chat);
assert.equal(opened.body.project.spec.after, spec.after);

// 3. a render answers at once; it finishes after the answer and is found when coming back
const r = await post({ action: "render", id, spec });
assert.equal(r.status, 200);
assert.equal(r.body.job.state, "rendering");
const t = Date.now();
await drain();
const back = await post({ action: "open", id });
const job = back.body.jobs[0];
assert.equal(job.state, "done", job.error);
assert.ok(job.downloadUrl && job.viewUrl, "links to the finished video");
console.log(`rendered in ${Date.now() - t} ms (job says ${job.ms} ms)`);
const mp4 = files.get(`videos/${job.videoPath}`)!.body;
const dir = await mkdtemp(path.join(tmpdir(), "reelflow-"));
const out = path.join(dir, "out.mp4");
await writeFile(out, mp4);
await checkPlate(out, spec, clip.duration);
const one = await post({ action: "job", id, jobId: job.id });
assert.equal(one.body.job.state, "done");
assert.ok((await post({ action: "list" })).body.projects.some((p: { id: string }) => p.id === id));

// 4. a video with no plate drawn (what the live server made with no fonts) is caught, not handed over
const bare = path.join(dir, "bare.mp4");
const src = path.join(dir, "src.mp4");
await writeFile(src, files.get(`videos/owner-reel-maker/${id}/source.mp4`)!.body);
await ffmpeg(["-y", "-i", src, "-vf", "scale=1080:-2,pad=1080:1920:(ow-iw)/2:(oh-ih)/2", "-an", bare]);
await assert.rejects(() => checkPlate(bare, spec, clip.duration), /didn't come out/);
console.log("flow checks ok");
