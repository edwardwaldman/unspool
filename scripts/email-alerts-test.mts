// Email sending safeguards, offline: the database, Resend and the phone alert (ntfy) answer from this file, so nothing
// real is sent. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/email-alerts-test.mts
// Checks:
// - the owner's "last 2 uploads failed" alert goes once when two checks of the same failure run at the same moment
//   (it went twice, 6 seconds apart, on 15 Dec), and still goes when the claim itself can't be made;
// - Resend refusing the sending domain alerts the owner's phone once an hour; an ordinary refusal (a bad address) and
//   a scheduled email the sending-only key can't cancel don't;
// - the welcome email waits for a confirmed address, a failed send is put back to "not sent", and the retry pass
//   (sendMissedWelcomes) delivers it later, once.

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.NEXT_PUBLIC_SITE_URL = "https://www.unspool.test";
process.env.RESEND_API_KEY = "re_test_offline";
process.env.OWNER_EMAILS = "owner@unspool.test";
process.env.NTFY_TOPIC = "unspool-test-topic";
for (const k of ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM", "ALERT_SMS_TO", "EMAIL_FROM"]) delete process.env[k];

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

type Row = Record<string, unknown>;
const HOUR = 3600_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const db: Record<string, Row[]> = { documents: [], profiles: [] };
const users = new Map<string, Row>();
const LATE = "00000000-0000-4000-8000-00000000000a", NEW = "00000000-0000-4000-8000-00000000000b", OLD = "00000000-0000-4000-8000-00000000000c";
const claims = new Map<string, number>();
let claimBroken = false;
let claimAlwaysYes = false;
let resendAnswer: { status: number; body: Row } = { status: 200, body: { id: "email_ok" } };
const sent: { to: string[]; subject: string }[] = [];
const pushes: string[] = [];

/** PostgREST filters as the app uses them: eq, in, is.null, gt (numbers or timestamps). */
function matches(row: Row, params: URLSearchParams) {
  for (const [col, f] of params) {
    if (["select", "limit", "order", "on_conflict", "columns"].includes(col)) continue;
    const v = row[col];
    if (f.startsWith("eq.") && String(v) !== f.slice(3)) return false;
    if (f.startsWith("in.(") && !f.slice(4, -1).split(",").map((s) => s.replace(/^"|"$/g, "")).includes(String(v))) return false;
    if (f === "is.null" && v !== null && v !== undefined) return false;
    if (f.startsWith("gt.")) {
      const a = typeof v === "number" ? v : Date.parse(String(v));
      const b = /^-?\d+(\.\d+)?$/.test(f.slice(3)) ? Number(f.slice(3)) : Date.parse(f.slice(3));
      if (!(a > b)) return false;
    }
  }
  return true;
}
const reply = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  let body: Row | Row[] | null = null;
  try {
    body = init?.body ? JSON.parse(String(init.body)) : null;
  } catch {} // ntfy's body is plain text
  // A little delay, so two checks started together really do overlap.
  await new Promise((r) => setTimeout(r, 5));
  if (url.host === "api.resend.com") {
    if (resendAnswer.status === 200) sent.push(...(Array.isArray(body) ? body : [body ?? {}]).map((m: Row) => ({ to: m.to as string[], subject: String(m.subject) })));
    return reply(resendAnswer.body, resendAnswer.status);
  }
  if (url.host === "ntfy.sh") {
    pushes.push(String(init?.body ?? ""));
    return reply({ id: "push" });
  }
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  if (url.pathname === "/rest/v1/rpc/claim_rate") {
    if (claimBroken) return reply({ message: "function claim_rate does not exist" }, 404);
    if (claimAlwaysYes) return reply(true);
    // Atomic, like the SQL function: count this hit only if under the limit.
    const { p_key, p_limit } = body as { p_key: string; p_limit: number };
    const n = claims.get(p_key) ?? 0;
    if (n >= p_limit) return reply(false);
    claims.set(p_key, n + 1);
    return reply(true);
  }
  const userPath = url.pathname.match(/^\/auth\/v1\/admin\/users\/([\w-]+)$/);
  if (userPath) return users.has(userPath[1]) ? reply(users.get(userPath[1])) : reply({ msg: "User not found" }, 404);
  const rows = db[url.pathname.replace("/rest/v1/", "")];
  if (!rows) return reply([]);
  const hit = rows.filter((r) => matches(r, url.searchParams));
  if (method === "GET") return reply(hit);
  if (method === "PATCH") {
    for (const r of hit) Object.assign(r, body as Row);
    return (new Headers(init?.headers).get("Prefer") ?? "").includes("return=representation") ? reply(hit) : reply(null, 204);
  }
  return reply([]);
}) as typeof fetch;

const { alertOnFailureStreak } = await import("../src/lib/failure-alert.ts");
const { cancelScheduled, sendEmail } = await import("../src/lib/email.ts");
const { sendWelcome, sendMissedWelcomes } = await import("../src/lib/welcome-email.ts");
const reset = () => {
  sent.length = 0;
  pushes.length = 0;
  claims.clear();
  claimBroken = false;
  claimAlwaysYes = false;
  resendAnswer = { status: 200, body: { id: "email_ok" } };
};
const alerts = () => sent.filter((m) => m.subject.includes("uploads failed"));

// --- The failure alert ---
db.documents = [
  { id: "doc-3", status: "failed", error: "Something went wrong", error_detail: "Anthropic 401: invalid x-api-key", test_mode: false, updated_at: ago(1000) },
  { id: "doc-2", status: "failed", error: "Something went wrong", error_detail: "Anthropic 401: invalid x-api-key", test_mode: false, updated_at: ago(60_000) },
  { id: "doc-1", status: "ready", error: null, error_detail: null, test_mode: false, updated_at: ago(HOUR) },
];
reset();
claimAlwaysYes = true; // the old behaviour: no claim, both checks send
await Promise.all([alertOnFailureStreak("doc-3"), alertOnFailureStreak("doc-3")]);
check(alerts().length === 2, `without a claim, two checks at once send twice (${alerts().length}): the 15 Dec double alert`);

reset();
await Promise.all([alertOnFailureStreak("doc-3"), alertOnFailureStreak("doc-3")]);
check(alerts().length === 1, `two checks of the same failure at once: one alert email (${alerts().length})`);
check(pushes.filter((p) => p.includes("uploads failed") || p.includes("AI key")).length === 1, `...and one phone alert (${pushes.length})`);
check(alerts()[0]?.subject === "⚠️ Unspool: the last 2 uploads failed", `the alert says 2 uploads (${alerts()[0]?.subject})`);
await alertOnFailureStreak("doc-3");
check(alerts().length === 1, "a third check of the same failure within the hour stays quiet");

reset();
claimBroken = true;
await alertOnFailureStreak("doc-3");
check(alerts().length === 1, "when the claim can't be made, the alert still goes (a duplicate beats a missed outage)");

reset();
await alertOnFailureStreak("doc-2");
check(alerts().length === 0, "an older failure's check never alerts (only the newest upload decides)");

// --- Resend refusing everything ---
reset();
resendAnswer = { status: 403, body: { name: "validation_error", message: "The unspool.cc domain is not verified. Please, add and verify your domain on https://resend.com/domains" } };
const err1 = await sendEmail({ to: "someone@example.test", subject: "Hi", html: "<p>Hi</p>", text: "Hi" });
const err2 = await sendEmail({ to: "someone@example.test", subject: "Hi", html: "<p>Hi</p>", text: "Hi" });
check(Boolean(err1?.includes("not verified")) && Boolean(err2), "the caller still gets Resend's error");
check(pushes.length === 1 && pushes[0].includes("not verified"), `domain refused: one phone alert for two failures (${pushes.length})`);

reset();
resendAnswer = { status: 422, body: { name: "validation_error", message: "Invalid `to` field." } };
await sendEmail({ to: "bad", subject: "Hi", html: "<p>Hi</p>", text: "Hi" });
check(pushes.length === 0, "a refused address alone doesn't page the owner");

reset();
resendAnswer = { status: 401, body: { name: "restricted_api_key", message: "This API key is restricted to only send emails" } };
const cancelErr = await cancelScheduled("4ef9a417-02e9-4d39-ad75-9611e0fcc33c");
check(Boolean(cancelErr?.includes("restricted")) && pushes.length === 0, "a scheduled email the sending-only key can't cancel doesn't page the owner (sending still works)");

// --- The welcome email ---
reset();
db.profiles = [
  { id: LATE, email: "late@example.test", welcome_sent_at: null, created_at: ago(3 * 24 * HOUR) },
  { id: NEW, email: "new@example.test", welcome_sent_at: null, created_at: ago(HOUR) },
  { id: OLD, email: "old@example.test", welcome_sent_at: null, created_at: ago(30 * 24 * HOUR) },
];
users.set(LATE, { id: LATE, email: "late@example.test", email_confirmed_at: null, created_at: ago(3 * 24 * HOUR) });
users.set(NEW, { id: NEW, email: "new@example.test", email_confirmed_at: ago(HOUR), created_at: ago(HOUR) });
users.set(OLD, { id: OLD, email: "old@example.test", email_confirmed_at: ago(30 * 24 * HOUR), created_at: ago(30 * 24 * HOUR) });
const welcomes = (to: string) => sent.filter((m) => m.subject === "Welcome to Unspool" && m.to.includes(to)).length;
const profile = (id: string) => db.profiles.find((p) => p.id === id)!;

check((await sendWelcome(LATE)) === false && welcomes("late@example.test") === 0 && profile(LATE).welcome_sent_at === null, "an unconfirmed sign-up gets no welcome yet, and stays 'not sent'");
users.get(LATE)!.email_confirmed_at = ago(60_000);
check((await sendWelcome(LATE)) && welcomes("late@example.test") === 1, "confirmed 3 days after the form: the welcome goes (the old 24-hour window missed it)");
check((await sendWelcome(OLD)) === false && welcomes("old@example.test") === 0, "an account older than a week never gets one");

resendAnswer = { status: 403, body: { name: "validation_error", message: "The unspool.cc domain is not verified." } };
await Promise.all([sendWelcome(NEW), sendWelcome(NEW)]);
check(welcomes("new@example.test") === 0 && profile(NEW).welcome_sent_at === null, "a refused send is put back to 'not sent'");
resendAnswer = { status: 200, body: { id: "email_ok" } };
const retried = await sendMissedWelcomes();
check(retried === 1 && welcomes("new@example.test") === 1 && profile(NEW).welcome_sent_at !== null, `the retry pass delivers it once Resend works again (${retried} sent)`);
check((await sendMissedWelcomes()) === 0 && welcomes("new@example.test") === 1, "a second retry pass sends nothing more");
await Promise.all([sendWelcome(LATE), sendWelcome(LATE), sendMissedWelcomes()]);
check(welcomes("late@example.test") === 1, "sign-ins racing the retry pass never double-send");

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
