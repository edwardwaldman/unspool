// The referral loop (lib/referral.ts, lib/referral-code.ts, /api/referral, /api/referral/open), offline: the database
// answers from this file (its two SQL functions are stood in for with the same rules as the migration), the request's
// cookies and headers are a jar per test, the viewer is made up and the temp-mail check is a stub, so nothing real is
// called, emailed or charged. Run with
//   node --experimental-transform-types --experimental-test-module-mocks --no-warnings --import ./scripts/lib/ts-register.mjs scripts/referral-test.mts
// Checks: codes and the signed cookie; the switch (off by default: no cookie, no record, no reward); attribution only
// for accounts made after the link was opened; nothing paid at sign-up; the reward paid once a reel is made, to both
// sides, through the ledger, once (a retry and two jobs at the same moment pay once); the abuse rules (same browser or
// network as the inviter, a browser already used by another account, a temporary inbox, the inviter's own address);
// the monthly cap; deleting an account; that the hooks are where accounts are made and reels finish; and card 14's
// A/B test on top of the switch (experiments row 'referrals': both on for new invites, control sees no card, both
// arms' exposures logged, a paused test still pays a friend already invited).
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { mock, test } from "node:test";
import assert from "node:assert/strict";

// ---- next/headers: a cookie jar and request headers per test ----
type G = { __jar: Map<string, string>; __hdr: Map<string, string>; __noColumn?: boolean; __settingsDown?: boolean };
const g = globalThis as unknown as G;
g.__jar = new Map();
g.__hdr = new Map();
const NEXT_HEADERS = `
const jar = () => globalThis.__jar;
export const cookies = async () => ({ get: (n) => (jar().has(n) ? { name: n, value: jar().get(n) } : undefined), getAll: () => [...jar()].map(([name, value]) => ({ name, value })), set: (n, v) => { jar().set(n, typeof v === "string" ? v : v?.value); }, delete: (n) => { jar().delete(n); } });
export const headers = async () => new Headers([...globalThis.__hdr]);`;
const NEXT_SERVER = `export function after() {}
export class NextResponse extends Response { static json(body, init) { const h = new Headers(init?.headers); h.set("Content-Type", "application/json"); return new Response(JSON.stringify(body), { ...init, headers: h }); } static next() { return new Response(null); } }`;
register(
  `data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, next) { if (s === "next/headers") return { url: "data:text/javascript,${encodeURIComponent(NEXT_HEADERS)}", shortCircuit: true }; if (s === "next/server") return { url: "data:text/javascript,${encodeURIComponent(NEXT_SERVER)}", shortCircuit: true }; return next(s, c); }`)}`,
);

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.test";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
process.env.IP_HASH_SALT = "salt-test";
process.env.NEXT_PUBLIC_SITE_URL = "https://www.unspool.test";

// ---- The database: just the tables and functions these modules touch ----
type Row = Record<string, unknown>;
const TABLES = ["app_settings", "referral_codes", "referrals", "credit_events", "documents", "reels", "usage_events", "visits", "profiles", "experiments", "experiment_assignments"] as const;
const db: Record<(typeof TABLES)[number], Row[]> = Object.fromEntries(TABLES.map((t) => [t, []])) as never;
const users = new Map<string, { id: string; email: string; created_at: string }>();
const rpcCalls: { fn: string; args: Row }[] = [];
const reset = () => {
  for (const t of TABLES) db[t] = [];
  users.clear();
  rpcCalls.length = 0;
  g.__jar.clear();
  g.__hdr.clear();
};

function matches(row: Row, params: URLSearchParams) {
  for (const [col, f] of params) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(col)) continue;
    const v = row[col];
    const s = v === null || v === undefined ? null : String(v);
    if (f.startsWith("eq.")) {
      if (s !== f.slice(3)) return false;
    } else if (f.startsWith("neq.")) {
      if (s === f.slice(4)) return false;
    } else if (f.startsWith("in.(")) {
      if (!f.slice(4, -1).split(",").map((x) => x.replace(/^"|"$/g, "")).includes(s ?? "")) return false;
    } else if (f === "is.null") {
      if (s !== null) return false;
    } else if (f === "not.is.null") {
      if (s === null) return false;
    } else throw new Error(`fake db: filter ${col}=${f} not handled`);
  }
  return true;
}
const UNIQUE: Partial<Record<(typeof TABLES)[number], string[]>> = { referral_codes: ["user_id", "code"], referrals: ["friend_id"] };
/** Column defaults the migration gives (the fake applies them on insert, as Postgres would). */
const DEFAULTS: Partial<Record<(typeof TABLES)[number], Row>> = { referrals: { status: "pending", device_shared: false }, referral_codes: { seen_networks: [], seen_devices: [] } };
const reply = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const monthStartET = () => {
  const d = new Date();
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit" }).formatToParts(d);
  const y = Number(parts.find((p) => p.type === "year")!.value);
  const m = Number(parts.find((p) => p.type === "month")!.value);
  return Date.UTC(y, m - 1, 1, 4); // within an hour of the real start: plenty for these tests
};

/** The migration's two SQL functions, with the same rules (the real ones were run on a scratch Postgres 16: see the PR). */
const RPC: Record<string, (a: Row) => unknown> = {
  claim_rate: () => true,
  claim_referral: (a) => {
    const stale = Date.now() - 15 * 60_000;
    const out: Row[] = [];
    for (const r of db.referrals) {
      if (r.friend_id !== a.p_friend) continue;
      if (r.status === "pending" || (r.status === "claimed" && Date.parse(String(r.claimed_at)) < stale)) {
        Object.assign(r, { status: "claimed", claimed_at: new Date().toISOString() });
        out.push({ ...r });
      }
    }
    return out;
  },
  grant_referral_reward: (a) => {
    const r = db.referrals.find((x) => x.id === a.p_referral);
    if (!r || r.status !== "claimed" || !r.friend_id) return "done";
    assert.equal(String(a.p_referrer_subject).split(":")[1], r.referrer_id, "the inviter's ledger subject is the inviter's");
    assert.equal(String(a.p_friend_subject).split(":")[1], r.friend_id, "the friend's ledger subject is the friend's");
    const month = monthStartET();
    const count = db.referrals.filter((x) => x.referrer_id === r.referrer_id && x.status === "rewarded" && Date.parse(String(x.rewarded_at)) >= month).length;
    if (count >= Number(a.p_monthly_cap)) {
      Object.assign(r, { status: "rejected", reject_reason: "monthly_cap" });
      return "capped";
    }
    for (const [subject, side] of [[a.p_referrer_subject, "referrer"], [a.p_friend_subject, "friend"]] as const) {
      const key = `referral:${r.id}:${side}`;
      if (!db.credit_events.some((e) => e.kind === "topup" && e.stripe_session_id === key)) db.credit_events.push({ subject, kind: "topup", topup_delta: a.p_reward, stripe_session_id: key });
    }
    Object.assign(r, { status: "rewarded", rewarded_at: new Date().toISOString(), reward: a.p_reward });
    return "ok";
  },
};

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const method = (init?.method ?? "GET").toUpperCase();
  if (url.host !== "supabase.test") return reply({ error: "offline" }, 404);
  const user = /^\/auth\/v1\/admin\/users\/([^/]+)$/.exec(url.pathname);
  if (user) {
    const u = users.get(user[1]);
    return u ? reply({ ...u, aud: "authenticated", app_metadata: {}, user_metadata: {} }) : reply({ msg: "User not found" }, 404);
  }
  const body = init?.body ? JSON.parse(String(init.body)) : null;
  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    const fn = url.pathname.slice("/rest/v1/rpc/".length);
    rpcCalls.push({ fn, args: body });
    if (!RPC[fn]) return reply({ message: `no function ${fn}` }, 404);
    return reply(RPC[fn](body));
  }
  const table = url.pathname.replace("/rest/v1/", "") as (typeof TABLES)[number];
  // Production before the migration: the column isn't there.
  if (table === "app_settings" && g.__noColumn) return reply({ code: "42703", message: "column app_settings.referrals does not exist" }, 400);
  // A passing failure (a statement timeout; 503s are retried by the client itself before it gives up).
  if (table === "app_settings" && g.__settingsDown) return reply({ code: "57014", message: "canceling statement due to statement timeout" }, 500);
  const rows = db[table];
  if (!rows) return reply({ message: `no table ${table}` }, 404);
  const prefer = new Headers(init?.headers).get("Prefer") ?? "";
  if (method === "GET") {
    let out = rows.filter((r) => matches(r, url.searchParams));
    const order = url.searchParams.get("order");
    if (order) {
      const [col, dir] = order.split(".");
      out = [...out].sort((x, y) => String(x[col]).localeCompare(String(y[col])) * (dir === "desc" ? -1 : 1));
    }
    const limit = Number(url.searchParams.get("limit"));
    return reply(limit ? out.slice(0, limit) : out);
  }
  if (method === "PATCH") {
    const hit = rows.filter((r) => matches(r, url.searchParams));
    for (const r of hit) Object.assign(r, body);
    return prefer.includes("return=representation") ? reply(hit) : reply(null, 204);
  }
  if (method === "POST") {
    let list = (Array.isArray(body) ? body : [body]) as Row[];
    // The exposure log's upsert (primary key experiment + visitor_id, ignore-duplicates): only new rows come back.
    if (table === "experiment_assignments" && prefer.includes("ignore-duplicates")) list = list.filter((r) => !rows.some((x) => x.experiment === r.experiment && x.visitor_id === r.visitor_id));
    for (const r of list) {
      for (const col of UNIQUE[table] ?? []) {
        if (r[col] != null && rows.some((x) => x[col] === r[col])) return reply({ code: "23505", message: `duplicate key value violates unique constraint (${col})` }, 409);
      }
      rows.push({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...structuredClone(DEFAULTS[table] ?? {}), ...r });
    }
    return prefer.includes("return=representation") ? reply(list, 201) : reply(null, 201);
  }
  return reply([]);
}) as typeof fetch;

// ---- The temp-mail check (blocked-email.ts does DNS lookups): a stub that knows one temp-mail domain ----
mock.module(new URL("../src/lib/blocked-email.ts", import.meta.url).href, {
  namedExports: { emailProblem: async (email: string) => (email.endsWith("@tempmail.test") ? "disposable" : null) },
});
// ---- The signed-in viewer, per test ----
let viewerId: string | null = null;
const realViewer = await import("../src/lib/viewer.ts");
mock.module(new URL("../src/lib/viewer.ts", import.meta.url).href, {
  namedExports: { ...realViewer, getViewer: async () => ({ userId: viewerId, email: null, profile: null, anonToken: null, subscribed: false, isOwner: false, realUserId: viewerId, realEmail: null, ownerUnlimited: false, ownerView: null }) },
});

const code = await import("../src/lib/referral-code.ts");
const exp = await import("../src/lib/experiments.ts");
const ref = await import("../src/lib/referral.ts");
const { POST: openPOST } = await import("../src/app/api/referral/open/route.ts");
const { GET: summaryGET } = await import("../src/app/api/referral/route.ts");

// ---- Helpers: people, browsers, documents ----
const VISITOR = "unspool_vid";
/** The referrals A/B test's row: forced to test (everyone sees the card) unless a test says otherwise. */
const setTest = (row: Row = {}) => {
  db.experiments = [{ key: "referrals", name: "Invite a friend", variants: ["control", "test"], enabled: true, forced_variant: "test", forced_until: null, started_at: new Date().toISOString(), note: null, updated_at: new Date().toISOString(), ...row }];
  exp.clearExperimentCache();
};
/** The master switch on, and the A/B test forced to its test arm (both on, everyone in): the loop as #26 built it. */
const turnOn = (settings: Row = { enabled: true, reward: 3, monthly_cap: 10 }, testRow: Row = {}) => {
  db.app_settings = [{ id: true, referrals: settings }];
  ref.clearReferralSettingsCache();
  setTest(testRow);
};
const person = (email: string, createdAt = new Date()) => {
  const id = crypto.randomUUID();
  users.set(id, { id, email, created_at: createdAt.toISOString() });
  db.profiles.push({ id, email, plan: "free" });
  return id;
};
/** This request comes from this browser (visitor cookie) on this network (IP). */
const browser = (visitor: string, ip: string) => {
  g.__jar.set(VISITOR, visitor);
  g.__hdr.set("x-forwarded-for", ip);
};
const openLink = async (c: string) => openPOST(new Request("https://www.unspool.test/api/referral/open", { method: "POST", body: JSON.stringify({ code: c }), headers: { "Content-Type": "application/json" } }));
/** The inviter opens their invite card (makes their code, notes their browser). */
const inviterCode = async (userId: string) => {
  viewerId = userId;
  const s = await (await summaryGET()).json();
  viewerId = null;
  assert.equal(s.enabled, true);
  return s.code as string;
};
const docWithReadyReel = (userId: string | null, opts: { ipHash?: string; testMode?: boolean; ready?: boolean } = {}) => {
  const id = crypto.randomUUID();
  db.documents.push({ id, user_id: userId, test_mode: opts.testMode ?? false, ip_hash: opts.ipHash ?? null, created_at: new Date().toISOString() });
  db.reels.push({ id: crypto.randomUUID(), document_id: id, index: 1, status: opts.ready === false ? "generating" : "ready" });
  return id;
};
const uuid = () => crypto.randomUUID();
const later = (ms: number) => new Date(Date.now() + ms);
/** An account deleted: the migration's foreign keys (inviter rows go, the friend's id is set null) and its
 * referrals_forget_friend trigger (only the address hash stays; a referral still waiting is closed). */
const deleteAccount = (id: string) => {
  users.delete(id);
  db.referral_codes = db.referral_codes.filter((c) => c.user_id !== id);
  db.referrals = db.referrals.filter((r) => r.referrer_id !== id);
  for (const r of db.referrals) {
    if (r.friend_id !== id) continue;
    Object.assign(r, { friend_id: null, friend_network: null, friend_device: null });
    if (r.status === "pending" || r.status === "claimed") Object.assign(r, { status: "rejected", reject_reason: "account_deleted" });
  }
};

/** The usual happy path up to the friend's account being attributed. Returns the two ids. */
async function invitedFriend(opts: { friendEmail?: string; friendIp?: string; friendVisitor?: string } = {}) {
  const inviter = person("inviter@example.test", new Date("2026-11-01T00:00:00Z"));
  browser(uuid(), "203.0.113.10");
  const c = await inviterCode(inviter);
  g.__jar.clear();
  browser(opts.friendVisitor ?? uuid(), opts.friendIp ?? "198.51.100.20");
  const opened = await (await openLink(c)).json();
  assert.equal(opened.ok, true, "the invite is noted in the friend's browser");
  const friend = person(opts.friendEmail ?? "friend@example.test", later(1000));
  await ref.attributeReferral(friend);
  return { inviter, friend, code: c };
}

// ================= Pure parts =================

test("invite codes: 12 letters and digits, no look-alikes, not repeated", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 3000; i++) {
    const c = code.newReferralCode();
    assert.match(c, code.REFERRAL_CODE);
    assert.doesNotMatch(c, /[0O1lI]/);
    seen.add(c);
  }
  assert.equal(seen.size, 3000);
  assert.equal(code.REFERRAL_CODE.test("short"), false);
  assert.equal(code.REFERRAL_CODE.test("abc/def../ghi"), false);
});

test("the invite cookie is signed: tampering, forging, expiry and future times are refused", async () => {
  const now = Date.now();
  const v = await code.inviteCookieValue("AbCdEfGhJkMn", now);
  assert.deepEqual(await code.readInviteCookie(v, now + 1000), { code: "AbCdEfGhJkMn", openedAt: now });
  const [c, t, s] = v.split(".");
  assert.equal(await code.readInviteCookie(`${c}.${(now - 86400e3).toString(36)}.${s}`, now), null, "an earlier time with the old signature");
  assert.equal(await code.readInviteCookie(`BbCdEfGhJkMn.${t}.${s}`, now), null, "another code with the old signature");
  assert.equal(await code.readInviteCookie(`${c}.${t}.${"A".repeat(s.length)}`, now), null, "a made-up signature");
  assert.equal(await code.readInviteCookie(`${c}.${t}`, now), null, "no signature");
  assert.equal(await code.readInviteCookie(v, now + 31 * 86400e3), null, "older than 30 days");
  assert.equal(await code.readInviteCookie(await code.inviteCookieValue("AbCdEfGhJkMn", now + 3600e3), now), null, "opened in the future");
  assert.equal(await code.readInviteCookie(undefined), null);
});

test("one mailbox, however it's written", () => {
  assert.equal(code.normalizeEmail("M.E+promo@GoogleMail.com"), "me@gmail.com");
  assert.equal(code.normalizeEmail("me@gmail.com"), "me@gmail.com");
  assert.equal(code.normalizeEmail("first.last+x@example.com"), "first.last@example.com");
  assert.equal(code.normalizeEmail("nope"), null);
});

test("settings: off unless switched on, odd values fall back to the defaults", () => {
  assert.deepEqual(code.parseReferralSettings(undefined), { enabled: false, reward: 3, monthlyCap: 10 });
  assert.deepEqual(code.parseReferralSettings({}), { enabled: false, reward: 3, monthlyCap: 10 });
  assert.equal(code.parseReferralSettings({ enabled: "true" }).enabled, false, "only a real true turns it on");
  assert.deepEqual(code.parseReferralSettings({ enabled: true, reward: 5, monthly_cap: 4 }), { enabled: true, reward: 5, monthlyCap: 4 });
  assert.deepEqual(code.parseReferralSettings({ enabled: true, reward: -2, monthly_cap: 2.5 }), { enabled: true, reward: 3, monthlyCap: 10 });
  assert.equal(code.parseReferralSettings({ enabled: true, reward: 999 }).reward, 3);
});

test("the monthly cap's month starts at midnight Eastern", () => {
  assert.equal(new Date(code.easternMonthStart(Date.parse("2026-12-17T20:00:00Z"))).toISOString(), "2026-12-01T05:00:00.000Z");
  assert.equal(new Date(code.easternMonthStart(Date.parse("2026-07-15T12:00:00Z"))).toISOString(), "2026-07-01T04:00:00.000Z");
  // 11:30 PM Eastern on Nov 30 is still November there.
  assert.equal(new Date(code.easternMonthStart(Date.parse("2026-12-01T04:30:00Z"))).toISOString(), "2026-11-01T04:00:00.000Z");
});

test("the abuse rules, one at a time", () => {
  const base: Parameters<typeof code.rewardVerdict>[0] = {
    friendCreatedAt: 2000,
    openedAt: 1000,
    friendEmail: "friend@example.test",
    referrerEmail: "inviter@example.test",
    emailProblem: null,
    friendDevices: ["d-friend"],
    referrerDevices: ["d-inviter"],
    friendNetworks: ["n-friend"],
    referrerNetworks: ["n-inviter"],
    deviceShared: false,
    emailRewardedBefore: false,
  };
  assert.deepEqual(code.rewardVerdict(base), { ok: true });
  const no = (patch: Partial<typeof base>) => {
    const v = code.rewardVerdict({ ...base, ...patch });
    return v.ok ? "ok" : v.reason;
  };
  assert.equal(no({ friendCreatedAt: 500 }), "account_before_link");
  assert.equal(no({ friendCreatedAt: Number.NaN }), "account_before_link");
  assert.equal(no({ emailProblem: "disposable" }), "blocked_email");
  assert.equal(no({ friendEmail: null }), "blocked_email");
  assert.equal(no({ friendEmail: "Inviter+2@example.test" }), "same_person");
  assert.equal(no({ emailRewardedBefore: true }), "already_rewarded");
  assert.equal(no({ friendDevices: ["x", "d-inviter"] }), "same_device");
  assert.equal(no({ friendNetworks: ["n-inviter"] }), "same_network");
  assert.equal(no({ deviceShared: true }), "device_shared");
  assert.equal(no({ friendDevices: [""], referrerDevices: [""] }), "ok", "empty hashes never match");
});

// ================= With the database =================

test("off by default: no cookie, no record, no reward, and the card says off", async () => {
  reset();
  const inviter = person("inviter@example.test");
  db.referral_codes.push({ user_id: inviter, code: "AbCdEfGhJkMn", seen_networks: [], seen_devices: [] });
  ref.clearReferralSettingsCache();
  viewerId = inviter;
  assert.deepEqual(await (await summaryGET()).json(), { enabled: false });
  viewerId = null;
  browser(uuid(), "198.51.100.20");
  assert.equal((await (await openLink("AbCdEfGhJkMn")).json()).ok, false);
  assert.equal(g.__jar.has(code.INVITE_COOKIE), false, "no invite cookie while off");
  // Even with a valid cookie from before it was switched off.
  g.__jar.set(code.INVITE_COOKIE, await code.inviteCookieValue("AbCdEfGhJkMn", Date.now() - 1000));
  const friend = person("friend@example.test", later(1000));
  await ref.attributeReferral(friend);
  assert.equal(db.referrals.length, 0);
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(friend)), "off");
  assert.equal(db.credit_events.length, 0);
});

test("before the migration (no settings column): off, and the failed read isn't repeated for 5 minutes", async () => {
  reset();
  turnOn();
  g.__noColumn = true;
  const friend = person("friend@example.test");
  try {
    assert.deepEqual(await ref.referralSettings(), { enabled: false, reward: 3, monthlyCap: 10 });
    assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(friend)), "off");
    g.__noColumn = false;
    // The column is there now (the migration ran) but this instance keeps its "off" for a few minutes.
    assert.equal((await ref.referralSettings()).enabled, false, "the failed read is cached");
  } finally {
    g.__noColumn = false;
  }
  ref.clearReferralSettingsCache();
  assert.equal((await ref.referralSettings()).enabled, true, "read again once the cache is cleared");
});

test("a failed read: a passing failure is asked again after 30 s, the missing column after 5 minutes", async () => {
  const realNow = Date.now;
  const at = (ms: number) => {
    Date.now = () => realNow() + ms;
  };
  try {
    reset();
    turnOn();
    g.__settingsDown = true;
    assert.equal((await ref.referralSettings()).enabled, false, "off while the read fails");
    g.__settingsDown = false;
    at(10_000);
    assert.equal((await ref.referralSettings()).enabled, false, "kept for a moment");
    at(31_000);
    assert.equal((await ref.referralSettings()).enabled, true, "a timeout doesn't switch referrals off for minutes");
    Date.now = realNow;
    turnOn();
    g.__noColumn = true;
    assert.equal((await ref.referralSettings()).enabled, false);
    g.__noColumn = false;
    at(31_000);
    assert.equal((await ref.referralSettings()).enabled, false, "the missing column is still kept after 30 s");
    at(5 * 60_000 + 1000);
    assert.equal((await ref.referralSettings()).enabled, true, "and asked again after 5 minutes");
  } finally {
    Date.now = realNow;
    g.__settingsDown = false;
    g.__noColumn = false;
    ref.clearReferralSettingsCache();
  }
});

test("a new account through the link: recorded at sign-up, paid only once a reel is made, to both, once", async () => {
  reset();
  turnOn();
  const { inviter, friend, code: c } = await invitedFriend();
  assert.equal(db.referrals.length, 1);
  const r = db.referrals[0];
  assert.equal(r.referrer_id, inviter);
  assert.equal(r.friend_id, friend);
  assert.equal(r.code, c);
  assert.equal(r.status, "pending");
  assert.equal(g.__jar.has(code.INVITE_COOKIE), false, "the invite cookie is used up by the account");
  assert.equal(db.credit_events.length, 0, "nothing is paid at sign-up");
  // A reel still being made pays nothing.
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(friend, { ready: false })), "none");
  assert.equal(db.credit_events.length, 0);
  // The first reel is made.
  const doc = docWithReadyReel(friend, { ipHash: "f".repeat(32) });
  assert.equal(await ref.rewardReferralForDocument(doc), "rewarded");
  assert.equal(r.status, "rewarded");
  assert.deepEqual(
    db.credit_events.map((e) => [e.subject, e.kind, e.topup_delta, e.stripe_session_id]).sort(),
    [
      [`u:${friend}`, "topup", 3, `referral:${r.id}:friend`],
      [`u:${inviter}`, "topup", 3, `referral:${r.id}:referrer`],
    ].sort(),
    "3 top-up credits each, keyed to the referral",
  );
  // The next reels, and a retry of this one, pay nothing more.
  assert.equal(await ref.rewardReferralForDocument(doc), "none");
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(friend)), "none");
  assert.equal(db.credit_events.length, 2);
  // The card shows it to both.
  viewerId = inviter;
  const s = await (await summaryGET()).json();
  assert.equal(s.rewarded, 1);
  assert.equal(s.rewardedThisMonth, 1);
  assert.equal(s.url, `https://www.unspool.test/i/${c}`);
  viewerId = friend;
  assert.equal((await (await summaryGET()).json()).invited, "rewarded");
  viewerId = null;
});

test("two jobs finishing at the same moment pay once (claim first)", async () => {
  reset();
  turnOn();
  const { friend } = await invitedFriend();
  const a = docWithReadyReel(friend);
  const b = docWithReadyReel(friend);
  const outcomes = await Promise.all([ref.rewardReferralForDocument(a), ref.rewardReferralForDocument(b), ref.rewardReferralForDocument(a)]);
  assert.equal(outcomes.filter((o) => o === "rewarded").length, 1, `one pays: ${outcomes.join(", ")}`);
  assert.equal(db.credit_events.length, 2);
  assert.equal(rpcCalls.filter((c) => c.fn === "grant_referral_reward").length, 1, "the grant is only asked for once");
});

test("a claim left by a job that died is taken again after 15 minutes, and pays once", async () => {
  reset();
  turnOn();
  const { friend } = await invitedFriend();
  Object.assign(db.referrals[0], { status: "claimed", claimed_at: new Date(Date.now() - 5 * 60_000).toISOString() });
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(friend)), "busy", "a fresh claim is left alone");
  db.referrals[0].claimed_at = new Date(Date.now() - 20 * 60_000).toISOString();
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(friend)), "rewarded");
  assert.equal(db.credit_events.length, 2);
});

test("only accounts made after the link was opened, one referral per account", async () => {
  reset();
  turnOn();
  const inviter = person("inviter@example.test", new Date("2026-11-01T00:00:00Z"));
  browser(uuid(), "203.0.113.10");
  const c = await inviterCode(inviter);
  g.__jar.clear();
  browser(uuid(), "198.51.100.20");
  const existing = person("old@example.test", new Date(Date.now() - 86400e3));
  await openLink(c);
  await ref.attributeReferral(existing);
  assert.equal(db.referrals.length, 0, "an existing account signing in isn't a new friend");
  assert.equal(g.__jar.has(code.INVITE_COOKIE), false, "and it used the cookie up");
  // A forged cookie (an earlier time) is ignored.
  g.__jar.set(code.INVITE_COOKIE, `${c}.${(Date.now() - 2 * 86400e3).toString(36)}.forgedsignaturexxxxxxxx`);
  await ref.attributeReferral(existing);
  assert.equal(db.referrals.length, 0);
  // The inviter's own link, opened by the inviter in a new account... is someone else; but their own account never.
  await openLink(c);
  await ref.attributeReferral(inviter);
  assert.equal(db.referrals.length, 0, "the inviter can't invite themselves");
  // A signed-in visitor opening a link gets no cookie.
  viewerId = existing;
  assert.equal((await (await openLink(c)).json()).signedIn, true);
  assert.equal(g.__jar.has(code.INVITE_COOKIE), false);
  viewerId = null;
  // An unknown or malformed code sets nothing.
  assert.equal((await (await openLink("ZZZZZZZZZZZZ")).json()).ok, false);
  assert.equal((await (await openLink("../../etc")).json()).ok, false);
  assert.equal(g.__jar.has(code.INVITE_COOKIE), false);
  // First touch: a second link opened later doesn't replace the first.
  const other = person("other@example.test", new Date("2026-11-01T00:00:00Z"));
  browser(uuid(), "203.0.113.99");
  const c2 = await inviterCode(other);
  browser(uuid(), "198.51.100.20");
  await openLink(c);
  const first = g.__jar.get(code.INVITE_COOKIE);
  await openLink(c2);
  assert.equal(g.__jar.get(code.INVITE_COOKIE), first, "the first invite is kept");
  const friend = person("friend@example.test", later(1000));
  await ref.attributeReferral(friend);
  assert.equal(db.referrals.length, 1);
  assert.equal(db.referrals[0].referrer_id, inviter);
  // Attributed once: a second sign-in through another link changes nothing.
  await openLink(c2);
  g.__jar.set(code.INVITE_COOKIE, await code.inviteCookieValue(c2, Date.now() - 5000));
  await ref.attributeReferral(friend);
  assert.equal(db.referrals.length, 1);
});

test("no reward on the inviter's browser or network, a shared browser, a temporary inbox or the inviter's own address", async () => {
  // The inviter's network (seen when they opened their card: 203.0.113.10).
  reset();
  turnOn();
  let f = await invitedFriend({ friendIp: "203.0.113.10" });
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(f.friend)), "rejected");
  assert.equal(db.referrals[0].reject_reason, "same_network");
  assert.equal(db.credit_events.length, 0);

  // The inviter's browser: the friend's account is later used in a browser the inviter used (the visit log).
  reset();
  turnOn();
  const shared = uuid();
  f = await invitedFriend();
  db.visits.push({ id: uuid(), visitor_id: shared, user_id: f.inviter, ip: "192.0.2.1", started_at: new Date().toISOString() });
  db.visits.push({ id: uuid(), visitor_id: shared, user_id: f.friend, ip: "192.0.2.77", started_at: new Date().toISOString() });
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(f.friend)), "rejected");
  assert.equal(db.referrals[0].reject_reason, "same_device");

  // The friend's document was uploaded from a network the inviter uploaded from.
  reset();
  turnOn();
  f = await invitedFriend();
  db.documents.push({ id: uuid(), user_id: f.inviter, ip_hash: "a".repeat(32), created_at: new Date().toISOString() });
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(f.friend, { ipHash: "a".repeat(32) })), "rejected");
  assert.equal(db.referrals[0].reject_reason, "same_network");

  // The friend's browser was already signed in to another account.
  reset();
  turnOn();
  const used = uuid();
  db.visits.push({ id: uuid(), visitor_id: used, user_id: uuid(), ip: "192.0.2.9", started_at: new Date().toISOString() });
  f = await invitedFriend({ friendVisitor: used });
  assert.equal(db.referrals[0].device_shared, true);
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(f.friend)), "rejected");
  assert.equal(db.referrals[0].reject_reason, "device_shared");

  // A temporary inbox.
  reset();
  turnOn();
  f = await invitedFriend({ friendEmail: "someone@tempmail.test" });
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(f.friend)), "rejected");
  assert.equal(db.referrals[0].reject_reason, "blocked_email");

  // The inviter's own address with a +tag.
  reset();
  turnOn();
  f = await invitedFriend({ friendEmail: "inviter+2@example.test" });
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(f.friend)), "rejected");
  assert.equal(db.referrals[0].reject_reason, "same_person");
  assert.equal(db.credit_events.length, 0);
});

test("an address rewarded before (account deleted and made again) earns nothing the second time", async () => {
  reset();
  turnOn();
  const f = await invitedFriend();
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(f.friend)), "rewarded");
  // The friend deletes the account (friend_id set null by the foreign key) and signs up again through a new link.
  deleteAccount(f.friend);
  assert.equal(db.referrals[0].status, "rewarded", "a paid referral stays paid");
  assert.ok(db.referrals[0].friend_email_hash, "and keeps the address hash");
  browser(uuid(), "198.51.100.21");
  await openLink(f.code);
  const again = person("friend@example.test", later(5000));
  await ref.attributeReferral(again);
  assert.equal(db.referrals.length, 2);
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(again)), "rejected");
  assert.equal(db.referrals[1].reject_reason, "already_rewarded");
  assert.equal(db.credit_events.length, 2);
});

test("a friend who deletes their account before a reel: no longer waiting on the inviter's card, only the address hash kept", async () => {
  reset();
  turnOn();
  const f = await invitedFriend();
  const r = db.referrals[0];
  assert.ok(r.friend_network && r.friend_device && r.friend_email_hash, "noted at sign-up");
  viewerId = f.inviter;
  assert.equal((await (await summaryGET()).json()).waiting, 1);
  deleteAccount(f.friend);
  assert.equal((await (await summaryGET()).json()).waiting, 0, "a referral that can't be paid isn't waiting");
  viewerId = null;
  assert.deepEqual([r.friend_id, r.friend_network, r.friend_device, r.status, r.reject_reason], [null, null, null, "rejected", "account_deleted"]);
  assert.ok(r.friend_email_hash);
  // The inviter deletes theirs: their code and referrals go with it.
  deleteAccount(f.inviter);
  assert.equal(db.referrals.length + db.referral_codes.length, 0);
});

test("at most monthly_cap rewards per inviter a month; test-mode and signed-out documents never count", async () => {
  reset();
  turnOn({ enabled: true, reward: 2, monthly_cap: 2 });
  const inviter = person("inviter@example.test", new Date("2026-11-01T00:00:00Z"));
  browser(uuid(), "203.0.113.10");
  const c = await inviterCode(inviter);
  const friends: string[] = [];
  for (let i = 0; i < 3; i++) {
    g.__jar.clear();
    browser(uuid(), `198.51.100.${30 + i}`);
    await openLink(c);
    const f = person(`friend${i}@example.test`, later(1000 + i));
    await ref.attributeReferral(f);
    friends.push(f);
  }
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(null)), "none", "a signed-out preview");
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(friends[0], { testMode: true })), "none", "the owner's test mode");
  const out = [];
  for (const f of friends) out.push(await ref.rewardReferralForDocument(docWithReadyReel(f)));
  assert.deepEqual(out, ["rewarded", "rewarded", "capped"]);
  assert.equal(db.credit_events.length, 4);
  assert.ok(db.credit_events.every((e) => e.topup_delta === 2), "the reward is the setting's");
  viewerId = inviter;
  const s = await (await summaryGET()).json();
  viewerId = null;
  assert.equal(s.rewardedThisMonth, 2);
  assert.equal(s.monthlyCap, 2);
});

// ================= Card 14: the A/B test on top of the switch =================

test("A/B test: 50/50 by browser, the control arm gets no card (and no code), both arms' exposures logged once", async () => {
  reset();
  turnOn(undefined, { forced_variant: null });
  const seen = { control: 0, test: 0 };
  for (let i = 0; i < 24; i++) {
    const u = person(`u${i}@example.test`);
    const vid = uuid();
    g.__jar.clear();
    browser(vid, `198.51.100.${i + 1}`);
    viewerId = u;
    const first = await (await summaryGET()).json();
    const again = await (await summaryGET()).json();
    viewerId = null;
    const arm = exp.bucket("referrals", vid);
    seen[arm]++;
    assert.equal(first.enabled, arm === "test", `the card follows the arm (${arm})`);
    assert.deepEqual(first.fresh, [{ key: "referrals", variant: arm }], "the first visit is logged as an exposure");
    assert.deepEqual(again.fresh, [], "once per browser");
    assert.equal(db.referral_codes.some((c) => c.user_id === u), arm === "test", "only the test arm's accounts get an invite code");
    const logged = db.experiment_assignments.filter((a) => a.visitor_id === vid);
    assert.equal(logged.length, 1);
    assert.equal(logged[0].variant, arm);
    assert.equal(logged[0].user_id, u, "the exposure is tied to the account");
  }
  assert.ok(seen.control > 0 && seen.test > 0, `both arms are used (${JSON.stringify(seen)})`);
});

test("A/B test: master switch off, or the test off, ended or forced to control: no card, no new invites", async () => {
  for (const [what, settings, row] of [
    ["master switch off", { enabled: false }, {}],
    ["test paused", undefined, { enabled: false }],
    ["test ended", undefined, { forced_until: new Date(Date.now() - 1000).toISOString() }],
    ["forced to control", undefined, { forced_variant: "control" }],
    ["no test row (migration not run)", undefined, null],
  ] as [string, Row | undefined, Row | null][]) {
    reset();
    turnOn(settings, row ?? {});
    if (row === null) {
      db.experiments = [];
      exp.clearExperimentCache();
    }
    const inviter = person("inviter@example.test", new Date("2026-11-01T00:00:00Z"));
    db.referral_codes.push({ user_id: inviter, code: "AbCdEfGhJkMn", seen_networks: [], seen_devices: [] });
    browser(uuid(), "203.0.113.10");
    viewerId = inviter;
    assert.equal((await (await summaryGET()).json()).enabled, false, `${what}: no card`);
    viewerId = null;
    g.__jar.clear();
    browser(uuid(), "198.51.100.20");
    assert.equal((await (await openLink("AbCdEfGhJkMn")).json()).ok, false, `${what}: the link notes nothing`);
    assert.equal(g.__jar.has(code.INVITE_COOKIE), false);
    g.__jar.set(code.INVITE_COOKIE, await code.inviteCookieValue("AbCdEfGhJkMn", Date.now() - 1000));
    const friend = person("friend@example.test", later(1000));
    await ref.attributeReferral(friend);
    assert.equal(db.referrals.length, 0, `${what}: no account recorded as invited`);
    assert.equal(db.experiment_assignments.length, 0, `${what}: no exposure logged`);
  }
});

test("A/B test paused after a friend was invited: no new invites, but that friend's reward is still paid", async () => {
  reset();
  turnOn();
  const { inviter, friend } = await invitedFriend();
  setTest({ enabled: false });
  viewerId = inviter;
  assert.equal((await (await summaryGET()).json()).enabled, false, "the card is gone while paused");
  viewerId = null;
  assert.equal(await ref.rewardReferralForDocument(docWithReadyReel(friend, { ipHash: "friend-net" })), "rewarded", "a promised reward is kept");
  assert.equal(db.credit_events.length, 2);
});

test("hooks: attribution where accounts are made, the reward where reels finish, events allow-listed", () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  assert.match(read("src/app/api/auth/claim/route.ts"), /await attributeReferral\(viewer\.userId\)/);
  assert.match(read("src/app/auth/callback/route.ts"), /if \(claimAnon\) await attributeReferral\(userId\)/);
  const pipeline = read("src/lib/pipeline.ts");
  assert.equal(pipeline.match(/await rewardReferralForDocument\(/g)?.length, 3, "generateReel, a copied family reel, a reused topic");
  const track = read("src/app/api/track/route.ts");
  assert.match(track, /"referral_link_opened", "referral_rewarded"/);
  const client = read("src/components/analytics/track.ts");
  assert.match(client, /\| "referral_link_opened"/);
  assert.match(client, /\| "referral_rewarded"/);
  // The card is in the Studio, never on the paywall.
  assert.match(read("src/components/studio/studio.tsx"), /<InviteCard \/>/);
  assert.doesNotMatch(read("src/components/reel/drip-gate.tsx"), /InviteCard|referral/i);
});
