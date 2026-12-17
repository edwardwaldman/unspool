// Unsubscribe links (lib/unsubscribe.ts and app/api/unsubscribe/route.ts): a link is signed for one address with a
// server secret, so it unsubscribes only that address; a changed address or token, or another server's link, is
// refused with 400 and changes nothing. The GET only asks (mail scanners open links); the POST (the button, or a mail
// app's one-click) unsubscribes.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { request, src, supabase, uuid } from "./helpers/app.mts";

const { unsubscribeUrl, checkUnsubscribe } = await import(src("lib/unsubscribe.ts"));
const { GET, POST } = await import(src("app/api/unsubscribe/route.ts"));

const parts = (url: string) => {
  const u = new URL(url);
  return { e: u.searchParams.get("e")!, t: u.searchParams.get("t")!, path: `${u.pathname}${u.search}` };
};
const b64 = (s: string) => Buffer.from(s).toString("base64url");

describe("signed links", () => {
  test("a link checks out for its own address (lowercased and trimmed)", () => {
    const { e, t } = parts(unsubscribeUrl(" Student@Example.TEST "));
    assert.equal(checkUnsubscribe(e, t), "student@example.test");
    assert.match(unsubscribeUrl("a@b.test"), /^https:\/\/www\.unspool\.test\/api\/unsubscribe\?e=[\w-]+&t=[\w-]{32}$/);
  });
  test("another address with this token, or a changed token, is refused", () => {
    const { e, t } = parts(unsubscribeUrl("student@example.test"));
    assert.equal(checkUnsubscribe(b64("victim@example.test"), t), null);
    assert.equal(checkUnsubscribe(e, `${t.slice(0, -1)}${t.endsWith("A") ? "B" : "A"}`), null);
    assert.equal(checkUnsubscribe(e, t.slice(0, 31)), null);
    assert.equal(checkUnsubscribe(e, `${t}x`), null);
    assert.equal(checkUnsubscribe(e, ""), null);
    assert.equal(checkUnsubscribe(null, t), null);
    assert.equal(checkUnsubscribe(e, null), null);
  });
  test("the signature depends on the server's secret: a link signed elsewhere doesn't work here", () => {
    const { e, t } = parts(unsubscribeUrl("student@example.test"));
    const saved = process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.SUPABASE_SERVICE_ROLE_KEY = "another-project-key";
    try {
      assert.equal(checkUnsubscribe(e, t), null);
      const other = parts(unsubscribeUrl("student@example.test"));
      assert.notEqual(other.t, t);
    } finally {
      process.env.SUPABASE_SERVICE_ROLE_KEY = saved;
    }
    assert.equal(checkUnsubscribe(e, t), "student@example.test");
  });
});

describe("the unsubscribe route", () => {
  beforeEach(() => supabase.reset());

  test("GET with a good link asks first and changes nothing", async () => {
    const { path } = parts(unsubscribeUrl("student@example.test"));
    const res = await GET(request(path));
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /<form method="post">/);
    assert.equal(supabase.rows("email_unsubscribes").length, 0);
  });
  test("GET or POST with a bad link is 400 and changes nothing", async () => {
    const { e } = parts(unsubscribeUrl("student@example.test"));
    for (const q of [`?e=${e}&t=forged`, `?e=${b64("victim@example.test")}&t=${parts(unsubscribeUrl("student@example.test")).t}`, "", "?e=&t="]) {
      assert.equal((await GET(request(`/api/unsubscribe${q}`))).status, 400, `GET ${q}`);
      assert.equal((await POST(request(`/api/unsubscribe${q}`, { method: "POST" }))).status, 400, `POST ${q}`);
    }
    assert.equal(supabase.callsTo("email_unsubscribes").length, 0);
  });
  test("the button's POST unsubscribes that address", async () => {
    const user = uuid();
    supabase.insert("profiles", { id: user, email: "student@example.test" });
    supabase.users.set(user, { id: user, email: "student@example.test", user_metadata: { marketing_opt_in: true, name: "Sam" } });
    const { e, t } = parts(unsubscribeUrl("student@example.test"));
    const form = new URLSearchParams({ e: encodeURIComponent(e), t: encodeURIComponent(t) });
    const res = await POST(request("/api/unsubscribe", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form.toString() }));
    assert.equal(res.status, 200);
    assert.deepEqual(supabase.rows("email_unsubscribes").map((r) => r.email), ["student@example.test"]);
    assert.deepEqual(supabase.users.get(user)?.user_metadata, { marketing_opt_in: false, name: "Sam" }, "the account's updates setting is unticked too, the rest kept");
  });
  test("a mail app's one-click POST (RFC 8058) unsubscribes, and twice is fine", async () => {
    const { path } = parts(unsubscribeUrl("student@example.test"));
    for (let i = 0; i < 2; i++) {
      const res = await POST(request(path, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "List-Unsubscribe=One-Click" }));
      assert.equal(res.status, 200);
    }
    assert.equal(supabase.rows("email_unsubscribes").length, 1);
  });
});
