// The paid-work limits (src/lib/rate-guard.ts), offline: the shared rate ledger (public.claim_rate) is a counter in this
// file, so nothing real is called. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/rate-guard-test.mts
// Checks: each route counts per viewer (account, else signed-out browser) and per network; going over either is a 429;
// a ledger that can't be read refuses (503) unless the route only sends work already paid for (failOpen); the owner
// is never limited; documents being set up are capped per account.
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";

const hits = new Map<string, number>();
let ledgerDown = false;
let settingUp = 0;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.pathname === "/rest/v1/rpc/claim_rate") {
    if (ledgerDown) return new Response(JSON.stringify({ message: "down" }), { status: 500, headers: { "Content-Type": "application/json" } });
    const { p_key, p_limit } = JSON.parse(String(init?.body)) as { p_key: string; p_limit: number };
    const n = hits.get(p_key) ?? 0;
    if (n >= p_limit) return new Response("false", { headers: { "Content-Type": "application/json" } });
    hits.set(p_key, n + 1);
    return new Response("true", { headers: { "Content-Type": "application/json" } });
  }
  if (url.pathname === "/rest/v1/documents") return new Response(null, { status: 200, headers: { "Content-Range": `*/${settingUp}` } });
  return new Response("[]", { headers: { "Content-Type": "application/json" } });
}) as typeof fetch;

const { limitPaidWork, PAID_WORK_LIMITS, maySetUpAnother, MAX_SETTING_UP, viewerKey } = await import("../src/lib/rate-guard.ts");

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};
const person = (userId: string | null, anonToken: string | null = null) => ({ userId, anonToken, isOwner: false, ownerUnlimited: false });

{
  hits.clear();
  const [max] = PAID_WORK_LIMITS.retry.viewer;
  const a = person("user-a");
  let allowed = 0;
  for (let i = 0; i < max + 5; i++) if ((await limitPaidWork("retry", a, "net-1")).ok) allowed++;
  check(allowed === max, `retry: ${max} per account in the window, then refused (${allowed} allowed)`);
  const over = await limitPaidWork("retry", a, "net-1");
  check(!over.ok && over.status === 429, "over the limit: 429");
  check((await limitPaidWork("retry", person("user-b"), "net-2")).ok, "another account on another network isn't affected");
}
{
  hits.clear();
  const [max] = PAID_WORK_LIMITS.retry.network;
  let allowed = 0;
  // Many throwaway accounts on one network: the network limit holds.
  for (let i = 0; i < max + 10; i++) if ((await limitPaidWork("retry", person(`throwaway-${i}`), "shared-net")).ok) allowed++;
  check(allowed === max, `retry: ${max} per network whichever account asks (${allowed} allowed)`);
}
{
  hits.clear();
  const [max] = PAID_WORK_LIMITS.ahead.viewer;
  const anon = person(null, "anon-browser-token");
  let allowed = 0;
  for (let i = 0; i < max + 3; i++) if ((await limitPaidWork("ahead", anon, "net-3", { failOpen: true })).ok) allowed++;
  check(allowed === max, `ahead: a signed-out browser is counted by its own token (${allowed} of ${max})`);
  check(viewerKey(anon) === "a:anon-browser-token" && viewerKey(person("u1")) === "u:u1" && viewerKey(person(null)) === null, "who a limit counts: the account, else the browser");
}
{
  hits.clear();
  // A class (or an office) on one network: every upload passes start, and the player calls ahead every 10 s while a
  // reel is being made. Signed-in work is limited per account, so a busy network never blocks its own viewers here.
  let allowed = 0;
  for (let i = 0; i < 300; i++) {
    const student = person(`student-${i}`);
    for (let k = 0; k < 4; k++) if ((await limitPaidWork("start", student, "school-net", { failOpen: true })).ok && (await limitPaidWork("ahead", student, "school-net", { failOpen: true })).ok) allowed++;
  }
  check(allowed === 1200 && ![...hits.keys()].some((k) => k.includes(":n:")), `start and ahead: 300 accounts on one network aren't limited as a network (${allowed} of 1200)`);
}
{
  hits.clear();
  ledgerDown = true;
  const r = await limitPaidWork("retry", person("user-a"), "net-1");
  check(!r.ok && r.status === 503, "ledger down: a route that starts paid work refuses (503)");
  check((await limitPaidWork("ahead", person("user-a"), "net-1", { failOpen: true })).ok, "ledger down: a route that only sends paid-for reels lets it through");
  ledgerDown = false;
}
{
  hits.clear();
  const owner = { userId: "owner", anonToken: null, isOwner: true, ownerUnlimited: false };
  let allowed = 0;
  for (let i = 0; i < 200; i++) if ((await limitPaidWork("make", owner, "owner-net")).ok) allowed++;
  check(allowed === 200 && hits.size === 0, "the owner is never limited (and never counted)");
}
{
  settingUp = MAX_SETTING_UP - 1;
  check(await maySetUpAnother("user-a"), `${MAX_SETTING_UP - 1} documents being set up: another may start`);
  settingUp = MAX_SETTING_UP;
  check(!(await maySetUpAnother("user-a")), `${MAX_SETTING_UP} being set up: the next waits`);
}

if (failures) {
  console.log(`${failures} failed`);
  process.exit(1);
}
console.log("all passed");
