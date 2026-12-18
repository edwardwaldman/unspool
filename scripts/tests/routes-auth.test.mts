// Route handlers called directly with Request objects (no server): who may call what. Signed out gets 401, someone
// else's document, reel or team gets 404 (so ids don't leak) or 403, the owner tools answer 404 to everyone but the
// owner, job and cron endpoints refuse calls without their secret, and malformed input gets 400 before anything is
// read or charged. The database is the in-memory one in helpers/fake-supabase.mts; Stripe and email are mocks.
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { actAs, body, params, profileRow, request, signedIn, signedOut, src, stripeState, supabase, uuid } from "./helpers/app.mts";
import { refused } from "./helpers/network.mts";

const route = (path: string) => import(src(`app/api/${path}/route.ts`));

const alice = profileRow({ id: uuid() });
const bob = profileRow({ id: uuid() });
const future = new Date(Date.now() + 5 * 864e5).toISOString();
const past = new Date(Date.now() - 2 * 864e5).toISOString();
const paid = (tier: "plus" | "pro" | "ultra", id = uuid()) => profileRow({ id, plan: "sub", tier, subscription_status: "active", stripe_customer_id: `cus_${id.slice(0, 6)}`, stripe_subscription_id: `sub_${id.slice(0, 6)}`, current_period_start: past, current_period_end: future });

let docId: string;
let reelId: string;
beforeEach(() => {
  supabase.reset();
  stripeState.reset();
  docId = uuid();
  reelId = uuid();
  supabase.insert("profiles", { ...alice }, { ...bob });
  supabase.insert("documents", { id: docId, user_id: alice.id, anon_token: null, status: "scripting", reel_count: 4, credit_reels: 1, unlocked: false, title: "Cell biology", created_at: past });
  supabase.insert("reels", { id: reelId, document_id: docId, index: 1, status: "ready", title: "Mitochondria" });
  actAs(signedOut());
});

after(() => {
  assert.deepEqual(refused, [], "no route tried to reach the network");
});

describe("documents/[id]", () => {
  test("GET: signed out, or another account, gets 404 (not the document)", async () => {
    const { GET } = await route("documents/[id]");
    assert.equal((await GET(request(`/api/documents/${docId}`), params({ id: docId }))).status, 404);
    actAs(signedIn(bob));
    assert.equal((await GET(request(`/api/documents/${docId}`), params({ id: docId }))).status, 404);
    actAs(signedIn(alice));
    assert.equal((await GET(request(`/api/documents/${docId}`), params({ id: docId }))).status, 200, "the owner gets it (so the 404s aren't missing test data)");
  });
  test("GET: a malformed id is 404 without a database read", async () => {
    const { GET } = await route("documents/[id]");
    actAs(signedIn(alice));
    const res = await GET(request("/api/documents/x' or 1=1"), params({ id: "x' or 1=1" }));
    assert.equal(res.status, 404);
    assert.equal(supabase.callsTo("documents").length, 0);
  });
  test("DELETE: another account gets 404 and the document stays", async () => {
    const { DELETE } = await route("documents/[id]");
    actAs(signedIn(bob));
    const res = await DELETE(request(`/api/documents/${docId}`, { method: "DELETE" }), params({ id: docId }));
    assert.equal(res.status, 404);
    assert.equal(supabase.rows("documents").length, 1);
    assert.equal(supabase.callsTo("documents", "DELETE").length, 0);
    actAs(signedIn(alice));
    assert.equal((await DELETE(request(`/api/documents/${docId}`, { method: "DELETE" }), params({ id: docId }))).status, 200, "the owner can delete it");
  });
});

describe("documents/[id]/stop, unlock, make, retry, ahead", () => {
  test("stop: 401 signed out, 404 for another account, and the owner gets past both", async () => {
    const { POST } = await route("documents/[id]/stop");
    const call = () => POST(request(`/api/documents/${docId}/stop`, { method: "POST" }), params({ id: docId }));
    assert.equal((await call()).status, 401);
    actAs(signedIn(bob));
    assert.equal((await call()).status, 404);
    assert.equal(supabase.callsTo("reels", "PATCH").length, 0, "nothing of alice's was stopped by bob");
    supabase.rows("documents")[0].status = "ready";
    actAs(signedIn(alice));
    assert.equal((await call()).status, 409, "the owner is let in (and told nothing is being made)");
  });
  test("unlock: 401 signed out, 404 for another account", async () => {
    const { POST } = await route("documents/[id]/unlock");
    const call = () => POST(request(`/api/documents/${docId}/unlock`, { method: "POST", json: { mode: "credits" } }), params({ id: docId }));
    assert.equal((await call()).status, 401);
    actAs(signedIn(paid("ultra", bob.id)));
    assert.equal((await call()).status, 404);
    assert.equal(supabase.calls.filter((c) => c.path.startsWith("rpc/claim_credits")).length, 0, "no credits were claimed");
    supabase.rpcs.set("claim_credits", () => 3);
    try {
      actAs(signedIn(paid("ultra", alice.id)));
      assert.equal((await call()).status, 200, "the owner gets past both checks");
      assert.deepEqual(supabase.callsTo("rpc/claim_credits").map((c) => (c.body as { p_subject?: string }).p_subject), [`u:${alice.id}`], "only the owner's credits were claimed");
    } finally {
      supabase.rpcs.delete("claim_credits");
    }
  });
  test("make: 401 signed out", async () => {
    const { POST } = await route("documents/[id]/make");
    assert.equal((await POST(request(`/api/documents/${docId}/make`, { method: "POST" }), params({ id: docId }))).status, 401);
  });
  test("retry: another account gets 404", async () => {
    const { POST } = await route("documents/[id]/retry");
    actAs(signedIn(bob));
    assert.equal((await POST(request(`/api/documents/${docId}/retry`, { method: "POST" }), params({ id: docId }))).status, 404);
    actAs(signedIn(alice));
    assert.equal((await POST(request(`/api/documents/${docId}/retry`, { method: "POST" }), params({ id: docId }))).status, 200, "the owner can retry it");
  });
  test("ahead: a reel index outside 1..MAX_REELS is 400; another account's document is 404", async () => {
    const { POST } = await route("documents/[id]/ahead");
    actAs(signedIn(alice));
    for (const index of [0, -1, 1.5, "2", 99, null]) {
      const res = await POST(request(`/api/documents/${docId}/ahead`, { method: "POST", json: { index } }), params({ id: docId }));
      assert.equal(res.status, 400, `index ${JSON.stringify(index)}`);
    }
    actAs(signedIn(bob));
    assert.equal((await POST(request(`/api/documents/${docId}/ahead`, { method: "POST", json: { index: 2 } }), params({ id: docId }))).status, 404);
    actAs(signedIn(alice));
    assert.equal((await POST(request(`/api/documents/${docId}/ahead`, { method: "POST", json: { index: 2 } }), params({ id: docId }))).status, 200, "the owner gets a good index through");
  });
});

describe("reels/[id]/share and edit", () => {
  test("share: 401 signed out, 404 for someone else's reel (GET and POST)", async () => {
    const { GET, POST } = await route("reels/[id]/share");
    assert.equal((await GET(request(`/api/reels/${reelId}/share`), params({ id: reelId }))).status, 401);
    assert.equal((await POST(request(`/api/reels/${reelId}/share`, { method: "POST", json: {} }), params({ id: reelId }))).status, 401);
    actAs(signedIn(bob));
    assert.equal((await GET(request(`/api/reels/${reelId}/share`), params({ id: reelId }))).status, 404);
    assert.equal((await POST(request(`/api/reels/${reelId}/share`, { method: "POST", json: {} }), params({ id: reelId }))).status, 404);
    assert.equal(supabase.callsTo("reel_shares", "POST").length, 0, "no share link was made");
    actAs(signedIn(alice));
    const own = await GET(request(`/api/reels/${reelId}/share`), params({ id: reelId }));
    assert.equal(own.status, 200, "the reel's owner can list its links");
    assert.deepEqual((await body(own)).shares, []);
  });
  test("edit: 401 signed out, 403 below Pro, 404 for someone else's reel, 400 for an empty or overlong request", async () => {
    const { POST } = await route("reels/[id]/edit");
    const call = (request_: unknown) => POST(request(`/api/reels/${reelId}/edit`, { method: "POST", json: { request: request_ } }), params({ id: reelId }));
    assert.equal((await call("make it simpler")).status, 401);
    actAs(signedIn(alice));
    const free = await call("make it simpler");
    assert.equal(free.status, 403);
    assert.equal((await body(free)).code, "pro_required");
    actAs(signedIn(paid("pro", bob.id)));
    assert.equal((await call("make it simpler")).status, 404);
    const proAlice = paid("pro", alice.id);
    supabase.rows("profiles")[0] = { ...proAlice };
    actAs(signedIn(proAlice));
    assert.equal((await call("hi")).status, 400, "under 3 characters");
    assert.equal((await call("x".repeat(5000))).status, 400, "far over the length cap");
    assert.equal(supabase.callsTo("reels", "PATCH").length, 0, "nothing was queued");
  });
});

describe("account, billing, checkout, credits, push, studio style", () => {
  test("account: GET and DELETE are 401 signed out; DELETE without the typed confirmation is 400", async () => {
    const { GET, DELETE } = await route("account");
    assert.equal((await GET()).status, 401);
    assert.equal((await DELETE(request("/api/account", { method: "DELETE", json: { confirm: "DELETE" } }))).status, 401);
    actAs(signedIn(alice));
    for (const confirm of [undefined, "delete", "yes", true]) {
      assert.equal((await DELETE(request("/api/account", { method: "DELETE", json: { confirm } }))).status, 400, `confirm ${JSON.stringify(confirm)}`);
    }
    assert.equal(supabase.rows("profiles").length, 2, "nobody was deleted");
  });
  test("billing portal: 401 signed out, 400 with no billing account yet", async () => {
    const { POST } = await route("billing/portal");
    assert.equal((await POST(request("/api/billing/portal", { method: "POST" }))).status, 401);
    actAs(signedIn(alice));
    assert.equal((await POST(request("/api/billing/portal", { method: "POST" }))).status, 400);
  });
  test("checkout: 401 signed out, before any Stripe call", async () => {
    const { POST } = await route("checkout");
    const res = await POST(request("/api/checkout", { method: "POST", json: { kind: "trial" } }));
    assert.equal(res.status, 401);
    assert.equal((await body(res)).code, "auth");
    assert.deepEqual(stripeState.calls, []);
  });
  test("credits: 401 signed out", async () => {
    const { GET } = await route("credits");
    assert.equal((await GET()).status, 401);
  });
  test("push subscribe: 401 signed out (POST and DELETE), 400 for a malformed subscription", async () => {
    const { POST, DELETE } = await route("push/subscribe");
    assert.equal((await POST(request("/api/push/subscribe", { method: "POST", json: {} }))).status, 401);
    assert.equal((await DELETE(request("/api/push/subscribe", { method: "DELETE", json: {} }))).status, 401);
    actAs(signedIn(alice));
    for (const subscription of [null, "x", { endpoint: "not a url" }, { endpoint: "https://push.example.test/1" }]) {
      assert.equal((await POST(request("/api/push/subscribe", { method: "POST", json: { subscription } }))).status, 400, JSON.stringify(subscription));
    }
  });
  test("studio style: 401 signed out, 403 on free, 400 for a style that isn't one", async () => {
    const { GET, POST } = await route("studio/style");
    assert.equal((await GET()).status, 401);
    assert.equal((await POST(request("/api/studio/style", { method: "POST", json: {} }))).status, 401);
    actAs(signedIn(alice));
    assert.equal((await POST(request("/api/studio/style", { method: "POST", json: { style: {} } }))).status, 403);
    actAs(signedIn(paid("plus", alice.id)));
    assert.equal((await POST(request("/api/studio/style", { method: "POST", json: { font: "<script>" } }))).status, 400);
  });
});

describe("teams", () => {
  let teamId: string;
  beforeEach(() => {
    teamId = uuid();
    supabase.insert("teams", { id: teamId, name: "Biology 101", owner_id: alice.id, join_code: "ABCDE12345", created_at: past });
    supabase.insert("team_members", { team_id: teamId, user_id: alice.id, role: "manager" });
    // A team is switched on while its owner's account has Teams.
    supabase.rows("profiles")[0].teams_enabled = true;
  });
  test("list and create: 401 signed out; creating needs Teams (403)", async () => {
    const { GET, POST } = await route("teams");
    assert.equal((await GET()).status, 401);
    assert.equal((await POST(request("/api/teams", { method: "POST", json: { name: "x" } }))).status, 401);
    actAs(signedIn(bob));
    const res = await POST(request("/api/teams", { method: "POST", json: { name: "My team" } }));
    assert.equal(res.status, 403);
    assert.equal(supabase.rows("teams").length, 1);
  });
  test("a team: 401 signed out, 404 to someone not in it", async () => {
    const { GET, PATCH } = await route("teams/[id]");
    assert.equal((await GET(request(`/api/teams/${teamId}`), params({ id: teamId }))).status, 401);
    actAs(signedIn(bob));
    assert.equal((await GET(request(`/api/teams/${teamId}`), params({ id: teamId }))).status, 404);
    assert.equal((await PATCH(request(`/api/teams/${teamId}`, { method: "PATCH", json: { action: "new_code" } }), params({ id: teamId }))).status, 404);
    // A plain member may look but not change the invite link; the manager gets past both checks to the input check.
    supabase.insert("team_members", { team_id: teamId, user_id: bob.id, role: "member" });
    assert.equal((await PATCH(request(`/api/teams/${teamId}`, { method: "PATCH", json: { action: "new_code" } }), params({ id: teamId }))).status, 403);
    actAs(signedIn(alice));
    assert.equal((await PATCH(request(`/api/teams/${teamId}`, { method: "PATCH", json: { action: "delete_everyone" } }), params({ id: teamId }))).status, 400);
    assert.equal(supabase.rows("teams")[0].join_code, "ABCDE12345", "the invite code is unchanged");
  });
  test("join: 401 signed out, 400 for a code that can't be one", async () => {
    const { POST } = await route("teams/join");
    assert.equal((await POST(request("/api/teams/join", { method: "POST", json: { code: "ABCDE12345" } }))).status, 401);
    actAs(signedIn(bob));
    for (const code of ["", "short", "has spaces!!", 12345]) {
      assert.equal((await POST(request("/api/teams/join", { method: "POST", json: { code } }))).status, 400, JSON.stringify(code));
    }
  });
});

describe("owner tools answer 404 to everyone but the owner", () => {
  const cases: [string, string][] = [
    ["owner", "GET"],
    ["owner", "POST"],
    ["owner/experiments", "GET"],
    ["owner/experiments", "POST"],
    ["owner/view", "GET"],
    ["owner/view", "POST"],
    ["owner/purchases", "GET"],
    ["owner/speed", "GET"],
    ["owner/ai", "GET"],
    ["owner/test-reels", "GET"],
    ["owner/test-reels", "POST"],
    ["owner/reset-free", "POST"],
  ];
  for (const [path, method] of cases) {
    test(`${method} /api/${path}`, async () => {
      const mod = await route(path);
      for (const who of [signedOut(), signedIn(alice), signedIn(paid("ultra", bob.id))]) {
        actAs(who);
        const req = request(`/api/${path}`, method === "GET" ? {} : { method, json: { key: "price_week", forced: "test", view: "free", on: true } });
        assert.equal((await mod[method](req)).status, 404, who.userId ? "a signed-in non-owner" : "signed out");
      }
    });
  }
  test("an owner is let past the gate (owner/view GET answers 200)", async () => {
    const { GET } = await route("owner/view");
    const owner = profileRow({ id: uuid(), email: "owner@unspool.test" });
    actAs(signedIn(owner, { owner: true }));
    assert.equal((await GET()).status, 200);
  });
});

describe("jobs and cron need their secret", () => {
  for (const path of ["jobs/process", "jobs/reel", "jobs/revoice"]) {
    test(`${path}: 401 with no secret or a wrong one`, async () => {
      const { POST } = await route(path);
      assert.equal((await POST(request(`/api/${path}`, { method: "POST", json: { documentId: uuid(), reelId: uuid() } }))).status, 401);
      const wrong = request(`/api/${path}`, { method: "POST", headers: { "x-job-secret": "guess" }, json: { documentId: uuid(), reelId: uuid() } });
      assert.equal((await POST(wrong)).status, 401);
    });
  }
  test("jobs/process and jobs/reel: the right secret with a malformed id is 400", async () => {
    for (const [path, key] of [["jobs/process", "documentId"], ["jobs/reel", "reelId"]] as const) {
      const { POST } = await route(path);
      const req = request(`/api/${path}`, { method: "POST", headers: { "x-job-secret": process.env.JOB_SECRET! }, json: { [key]: "../../etc" } });
      assert.equal((await POST(req)).status, 400, path);
    }
  });
  for (const path of ["cron/cleanup", "cron/push"]) {
    test(`${path}: 401 without the cron secret (and nothing is deleted or sent)`, async () => {
      const { GET } = await route(path);
      assert.equal((await GET(request(`/api/${path}`))).status, 401);
      assert.equal((await GET(request(`/api/${path}`, { headers: { authorization: "Bearer guess" } }))).status, 401);
      assert.equal((await GET(request(`/api/${path}`, { headers: { authorization: process.env.CRON_SECRET! } }))).status, 401, "the secret without 'Bearer '");
      assert.equal(supabase.calls.length, 0);
    });
  }
});

describe("public forms refuse malformed input with 400", () => {
  test("demo request: missing fields or a bad email", async () => {
    const { POST } = await route("demo-request");
    const ok = { name: "Sam", company: "School", teamSize: "1-10", email: "sam@school.example" };
    assert.equal((await POST(request("/api/demo-request", { method: "POST", json: { ...ok, name: "" } }))).status, 400);
    assert.equal((await POST(request("/api/demo-request", { method: "POST", json: { ...ok, teamSize: "a million" } }))).status, 400);
    assert.equal((await POST(request("/api/demo-request", { method: "POST", json: { ...ok, email: "not-an-email" } }))).status, 400);
  });
  test("progress: a reel id that isn't a uuid", async () => {
    const { POST } = await route("progress");
    actAs(signedIn(alice));
    assert.equal((await POST(request("/api/progress", { method: "POST", json: { reelId: "1;drop" } }))).status, 400);
  });
  test("uploads: no file name, an unsupported type, a bad size, a too-short topic", async () => {
    const { POST } = await route("uploads");
    const bad = [{}, { fileName: "notes.exe", size: 100 }, { fileName: "notes.pdf", size: -5 }, { fileName: "notes.pdf", size: 1.5 }, { fileName: "notes.pdf", size: 60 * 1024 * 1024 }, { prompt: "a" }];
    for (const b of bad) assert.equal((await POST(request("/api/uploads", { method: "POST", json: b }))).status, 400, JSON.stringify(b));
    assert.equal(supabase.callsTo("documents", "POST").length, 0, "no document was created");
  });
});

describe("the sign-in callback keeps people on this site", () => {
  test("a next= that leaves the site falls back to the home page; a same-site one is kept", async () => {
    const { GET } = await import(src("app/auth/callback/route.ts"));
    const go = async (q: string) => new URL((await GET(request(`/auth/callback${q}`))).headers.get("location") ?? "");
    for (const evil of ["https://evil.example", "//evil.example", "/\\evil.example"]) {
      const to = await go(`?error=access_denied&next=${encodeURIComponent(evil)}`);
      assert.equal(to.origin, "https://www.unspool.test");
      assert.equal(to.searchParams.get("next"), "/", evil);
    }
    const kept = await go(`?error=access_denied&next=${encodeURIComponent("/s/abc?reel=2")}`);
    assert.equal(kept.searchParams.get("next"), "/s/abc?reel=2");
    const missing = await go("?next=/studio");
    assert.equal(missing.pathname, "/login");
    assert.equal(missing.searchParams.get("error"), "missing_code");
  });
  test("without next=, the saved next-path cookie is used (written encoded, as the sign-in window writes it); one that doesn't decode is left out", async () => {
    const { GET } = await import(src("app/auth/callback/route.ts"));
    const { NEXT_COOKIE } = await import(src("lib/config.ts"));
    const nextFrom = async (rawCookie: string) => {
      const req = request("/auth/callback?error=access_denied");
      (globalThis as unknown as { __jar: Map<string, string> }).__jar.set(NEXT_COOKIE, rawCookie);
      return new URL((await GET(req)).headers.get("location") ?? "").searchParams.get("next");
    };
    assert.equal(await nextFrom(encodeURIComponent("/s/abc?reel=2")), "/s/abc?reel=2");
    assert.equal(await nextFrom(encodeURIComponent("https://evil.example")), "/", "the cookie can't send anyone off the site either");
    assert.equal(await nextFrom("%E0%A4%A"), "/", "Next leaves out a cookie whose value doesn't decode, so sign-in still finishes");
  });
});
