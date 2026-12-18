// The Stripe webhook (app/api/stripe/webhook/route.ts) only acts on events Stripe signed: no signature, a forged or
// stale one, or one made with another secret is 400 before anything is read or written. The signatures are checked
// by the real Stripe SDK (pure crypto, offline); its HTTP client is switched to fetch, which the tests' network guard
// refuses, so not even an accidental API call can leave the process.
import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { request, src, stripeMock, supabase } from "./helpers/app.mts";
import { refused } from "./helpers/network.mts";

stripeMock.restore();
const { default: RealStripe } = await import("stripe");
class OfflineStripe extends RealStripe {
  constructor(key: string, config: Record<string, unknown> = {}) {
    super(key, { ...config, httpClient: RealStripe.createFetchHttpClient(), maxNetworkRetries: 0 });
  }
}
mock.module("stripe", { defaultExport: OfflineStripe });
const { POST } = await import(src("app/api/stripe/webhook/route.ts"));

const SECRET = process.env.STRIPE_WEBHOOK_SECRET!;
const sdk = new OfflineStripe("sk_test_offline");
// An event the route doesn't act on (no database or Stripe call), so a valid signature can be shown to pass.
const payload = JSON.stringify({ id: "evt_test_1", object: "event", type: "customer.created", api_version: "2025-01-01", created: Math.floor(Date.now() / 1000), data: { object: { id: "cus_test_1", object: "customer" } } });
const sign = (opts: { secret?: string; timestamp?: number; body?: string } = {}) =>
  sdk.webhooks.generateTestHeaderString({ payload: opts.body ?? payload, secret: opts.secret ?? SECRET, timestamp: opts.timestamp });
const send = (headers: Record<string, string>, body = payload) => POST(request("/api/stripe/webhook", { method: "POST", headers: { "content-type": "application/json", ...headers }, body }));

test("no signature, or no webhook secret configured: 400", async () => {
  assert.equal((await send({})).status, 400);
  const saved = process.env.STRIPE_WEBHOOK_SECRET;
  delete process.env.STRIPE_WEBHOOK_SECRET;
  try {
    assert.equal((await send({ "stripe-signature": sign() })).status, 400);
  } finally {
    process.env.STRIPE_WEBHOOK_SECRET = saved;
  }
});

test("forged, re-used on another body, signed with another secret, or stale: 400", async () => {
  supabase.reset();
  assert.equal((await send({ "stripe-signature": "t=1,v1=deadbeef" })).status, 400);
  assert.equal((await send({ "stripe-signature": sign() }, payload.replace("cus_test_1", "cus_victim"))).status, 400, "the signature covers the body");
  assert.equal((await send({ "stripe-signature": sign({ secret: "whsec_someone_else" }) })).status, 400);
  assert.equal((await send({ "stripe-signature": sign({ timestamp: Math.floor(Date.now() / 1000) - 3600 }) })).status, 400, "older than Stripe's 5-minute tolerance");
  assert.equal(supabase.calls.length, 0, "nothing was read or written");
});

test("a signature Stripe made with our secret is accepted", async () => {
  const res = await send({ "stripe-signature": sign() });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { received: true });
  assert.deepEqual(refused, [], "no network call was attempted");
});
