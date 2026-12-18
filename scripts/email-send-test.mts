// Sending email when Resend can't be reached, and the unsubscribe link's host, offline: Resend, ntfy and the database
// are stand-ins in this file, so nothing leaves this machine. Run with
//   node --experimental-transform-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/email-send-test.mts
// Checks:
// - sendEmail/sendBatch return an error message instead of throwing when the request to Resend fails (DNS, reset,
//   TLS) or hangs (each waits 10 s, a batch 30 s);
// - so a demo request still sends the owner's phone alert and answers 200, and the failure alert still sends its
//   text alert;
// - the one-click unsubscribe link (List-Unsubscribe) is on www.unspool.cc, which serves the app, not the bare
//   domain, which answers mail apps' POST with a redirect; previews and local runs keep their own host.
import { register } from "node:module";

const NEXT_HEADERS = `export const cookies = async () => ({ get: () => undefined, getAll: () => [], set() {}, delete() {} }); export const headers = async () => new Headers();`;
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.RESEND_API_KEY = "re_test_offline";
process.env.NTFY_TOPIC = "offline-test-topic";
process.env.OWNER_EMAILS = "owner@example.test";
process.env.IP_HASH_SALT = "x";
// What production has: the bare domain, which Vercel redirects to www.
process.env.NEXT_PUBLIC_SITE_URL = "https://unspool.cc";

let failures = 0;
const check = (ok: boolean, what: string, got?: unknown) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${ok || got === undefined ? "" : ` (got ${JSON.stringify(got)})`}`);
};

// The waits are cut short here (the real ones are 10 s and 30 s), and the asked-for length is recorded.
const asked: number[] = [];
const realTimeout = AbortSignal.timeout.bind(AbortSignal);
AbortSignal.timeout = (ms: number) => (asked.push(ms), realTimeout(Math.min(ms, 50)));

let resendMode: "down" | "hang" | "ok" = "down";
const calls: string[] = [];
const resendBodies: Record<string, unknown>[] = [];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  calls.push(`${(init?.method ?? "GET").toUpperCase()} ${url.host}${url.pathname}`);
  if (url.host === "api.resend.com") {
    resendBodies.push(JSON.parse(String(init?.body ?? "{}")));
    if (resendMode === "down") throw new TypeError("fetch failed");
    if (resendMode === "hang")
      return new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason)));
    return json({ id: "email-1" });
  }
  if (url.host === "ntfy.sh") return json({ id: "n1" });
  if (url.host === "supabase.test") {
    if (url.pathname.includes("/rpc/claim_rate")) return json(true);
    if (url.pathname === "/rest/v1/documents")
      return json([
        { id: "d2", status: "failed", error: "x", error_detail: "Anthropic 401: invalid x-api-key", test_mode: false, updated_at: "2026-12-17T19:00:00Z" },
        { id: "d1", status: "failed", error: "x", error_detail: "Anthropic 401: invalid x-api-key", test_mode: false, updated_at: "2026-12-17T18:59:00Z" },
        { id: "d0", status: "ready", error: null, error_detail: null, test_mode: false, updated_at: "2026-12-17T18:00:00Z" },
      ]);
    return json([]);
  }
  return json({}, 404);
}) as typeof fetch;

/** The promise's value, or "hung" when it doesn't settle in time, or "threw: ..." when it rejects. */
const settle = <T,>(p: Promise<T>, ms = 3000) =>
  Promise.race([p.then((v) => v as T | string, (e: unknown) => `threw: ${e instanceof Error ? e.message : String(e)}`), new Promise<string>((r) => setTimeout(() => r("hung"), ms))]);

const { sendBatch, sendEmail } = await import("../src/lib/email.ts");
const mail = { to: "someone@example.test", subject: "[QA] offline", text: "hi", html: "<p>hi</p>" };

console.log("\n== Resend can't be reached");
resendMode = "down";
let r = await settle(sendEmail(mail));
check(r === "fetch failed", "sendEmail returns the error instead of throwing", r);
const batch = await settle(sendBatch([mail, { ...mail, to: "other@example.test" }]));
check(typeof batch === "object" && batch.sent === 0 && batch.errors[0] === "fetch failed", "sendBatch returns the error instead of throwing", batch);

console.log("\n== Resend hangs");
resendMode = "hang";
asked.length = 0;
r = await settle(sendEmail(mail));
check(typeof r === "string" && r !== "hung" && !r.startsWith("threw"), "sendEmail gives up and returns an error", r);
check(asked[0] === 10_000, "  ... after 10 seconds", asked);
asked.length = 0;
const slow = await settle(sendBatch([mail]));
check(typeof slow === "object" && slow.sent === 0 && slow.errors.length === 1, "sendBatch gives up and returns an error", slow);
check(asked[0] === 30_000, "  ... after 30 seconds for a batch", asked);

console.log("\n== The phone alert still goes when the email can't");
resendMode = "down";
calls.length = 0;
const { POST } = await import("../src/app/api/demo-request/route.ts");
const res = await settle(
  POST(new Request("https://www.unspool.cc/api/demo-request", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "A Person", email: "lead@example.test", company: "Acme", teamSize: "26-100", notes: "" }) })),
);
check(res instanceof Response && res.status === 200, "a demo request answers 200, not 500", res instanceof Response ? res.status : res);
check(calls.some((c) => c.includes("ntfy.sh")), "  ... and the owner's phone alert was sent", calls);

calls.length = 0;
const { alertOnFailureStreak } = await import("../src/lib/failure-alert.ts");
const alerted = await settle(alertOnFailureStreak("d2"));
check(alerted === undefined, "the failure alert returns normally", alerted);
check(calls.some((c) => c.includes("ntfy.sh")), "  ... and its text alert was sent", calls);

console.log("\n== The one-click unsubscribe link");
const { canonicalSiteUrl } = await import("../src/lib/config.ts");
const { checkUnsubscribe, unsubscribeUrl } = await import("../src/lib/unsubscribe.ts");
const link = unsubscribeUrl("Someone@Example.test");
check(link.startsWith("https://www.unspool.cc/api/unsubscribe?e="), "built on https://www.unspool.cc, not the bare domain", link);
const u = new URL(link);
check(checkUnsubscribe(u.searchParams.get("e"), u.searchParams.get("t")) === "someone@example.test", "  ... and its signature still checks out");
resendMode = "ok";
resendBodies.length = 0;
await sendEmail({ ...mail, unsubscribe: link });
const headers = (resendBodies[0]?.headers ?? {}) as Record<string, string>;
check(headers["List-Unsubscribe"] === `<${link}>` && headers["List-Unsubscribe"].startsWith("<https://www.unspool.cc/") && headers["List-Unsubscribe-Post"] === "List-Unsubscribe=One-Click", "the List-Unsubscribe header Resend gets carries the www link", headers);

const cases: [string | undefined, string | undefined, string][] = [
  ["https://unspool.cc", undefined, "https://www.unspool.cc"],
  ["https://unspool.cc/", undefined, "https://www.unspool.cc"],
  ["http://unspool.cc", undefined, "https://www.unspool.cc"],
  ["https://www.unspool.cc", undefined, "https://www.unspool.cc"],
  ["https://unspool.cc.example.test", undefined, "https://unspool.cc.example.test"],
  [undefined, "unspool-git-qa-x.vercel.app", "https://unspool-git-qa-x.vercel.app"],
  [undefined, undefined, "http://localhost:3000"],
];
for (const [site, vercel, want] of cases) {
  if (site === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = site;
  if (vercel === undefined) delete process.env.VERCEL_URL;
  else process.env.VERCEL_URL = vercel;
  const got = canonicalSiteUrl();
  check(got === want, `canonicalSiteUrl() with ${site ?? `VERCEL_URL=${vercel ?? "(none)"}`} is ${want}`, got);
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
