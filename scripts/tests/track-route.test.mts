// The visit log endpoint (app/api/track/route.ts): anyone may post, so it only keeps known event names, caps what a
// batch can carry, takes who the visitor is from the server (never from the body), keeps only the referrer's origin,
// and stores nothing for a malformed or oversized post or once the network's hourly budget is spent.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { actAs, profileRow, request, signedIn, signedOut, src, supabase, uuid } from "./helpers/app.mts";

const { POST } = await import(src("app/api/track/route.ts"));
const { VISITOR_COOKIE } = await import(src("lib/experiments.ts"));

const jar = () => (globalThis as unknown as { __jar: Map<string, string> }).__jar;
const tracked = () => supabase.callsTo("rpc/track_visit");
const lastArgs = () => tracked().at(-1)?.body as Record<string, unknown>;
const post = (payload: unknown, headers: Record<string, string> = {}) =>
  POST(request("/api/track", { method: "POST", headers, body: typeof payload === "string" ? payload : JSON.stringify(payload) }));
const visit = () => ({ visit: uuid(), events: [{ t: 10, name: "open" }] });

beforeEach(() => {
  supabase.reset();
  supabase.rpcs.set("claim_rate", () => true);
  actAs(signedOut());
});

describe("what gets stored", () => {
  test("a good batch is stored once, answering 204", async () => {
    const res = await post(visit());
    assert.equal(res.status, 204);
    assert.equal(tracked().length, 1);
    assert.deepEqual(lastArgs().p_events, [{ t: 10, name: "open" }]);
  });
  test("only allow-listed event names are kept", async () => {
    await post({ visit: uuid(), events: [{ t: 1, name: "open" }, { t: 2, name: "drop_table" }, { t: 3, name: "checkout_clicked", detail: "trial" }, { t: 4, name: "__proto__" }, { t: 5 }, null, "open"] });
    assert.deepEqual((lastArgs().p_events as { name: string }[]).map((e) => e.name), ["open", "checkout_clicked"]);
  });
  test("nothing known in the batch: nothing is stored", async () => {
    await post({ visit: uuid(), events: [{ t: 1, name: "made_up" }] });
    assert.equal(tracked().length, 0);
  });
  test("at most 50 events a batch, details cut to 160 characters, times clamped to one day", async () => {
    // 60 events with 200-character details: still under the 16 KB body limit.
    const events = Array.from({ length: 60 }, (_, i) => ({ t: i === 0 ? -50 : i === 1 ? 9e12 : i, name: "page", detail: "x".repeat(200) }));
    assert.ok(JSON.stringify({ visit: uuid(), events }).length < 16_384);
    await post({ visit: uuid(), events });
    const stored = lastArgs().p_events as { t: number; detail: string }[];
    assert.equal(stored.length, 50);
    assert.ok(stored.every((e) => e.detail.length === 160));
    assert.equal(stored[0].t, 0);
    assert.equal(stored[1].t, 864e5);
    assert.equal(lastArgs().p_max, 300, "the per-visit cap is passed to SQL");
  });
  test("malformed or oversized posts store nothing", async () => {
    for (const bad of ["", "not json", JSON.stringify({ visit: "nope", events: [] }), JSON.stringify({ visit: uuid(), events: "open" }), JSON.stringify({ visit: uuid(), events: [{ name: "open", detail: "x".repeat(20_000) }] })]) {
      assert.equal((await post(bad)).status, 204);
    }
    assert.equal(tracked().length, 0);
  });
  test("over the network's hourly budget: nothing is stored", async () => {
    supabase.rpcs.set("claim_rate", () => false);
    assert.equal((await post(visit())).status, 204);
    assert.equal(tracked().length, 0);
  });
});

describe("who the visitor is comes from the server", () => {
  test("user and email from the session, never from the body; the referrer is cut to its origin", async () => {
    const p = profileRow({ id: uuid() });
    actAs(signedIn(p));
    await post({ ...visit(), user_id: uuid(), email: "someone-else@example.test", referrer: "https://search.example/q?term=private%20thing", landing: "/pricing" }, { "x-forwarded-for": "203.0.113.9, 10.0.0.1", "x-vercel-ip-country": "GB" });
    const a = lastArgs();
    assert.equal(a.p_user_id, p.id);
    assert.equal(a.p_email, p.email);
    assert.equal(a.p_referrer, "https://search.example");
    assert.equal(a.p_ip, "203.0.113.9");
    assert.equal(a.p_country, "GB");
    assert.equal(a.p_landing, "/pricing");
  });
  test("signed out is logged without an account; a bad referrer is dropped", async () => {
    await post({ ...visit(), referrer: "javascript:alert(1)" });
    assert.equal(lastArgs().p_user_id, null);
    assert.equal(lastArgs().p_referrer, null);
  });
  test("the visitor cookie is issued when missing or malformed, and kept when valid", async () => {
    await post(visit());
    const issued = jar().get(VISITOR_COOKIE);
    assert.match(issued ?? "", /^[0-9a-f-]{36}$/);
    assert.equal(lastArgs().p_visitor, issued);
    const mine = uuid();
    const req = request("/api/track", { method: "POST", body: JSON.stringify(visit()) });
    jar().set(VISITOR_COOKIE, mine);
    await POST(req);
    assert.equal(lastArgs().p_visitor, mine);
    const forged = request("/api/track", { method: "POST", body: JSON.stringify(visit()) });
    jar().set(VISITOR_COOKIE, "x' or '1'='1");
    await POST(forged);
    assert.notEqual(lastArgs().p_visitor, "x' or '1'='1");
    assert.match(String(lastArgs().p_visitor), /^[0-9a-f-]{36}$/);
  });
});
