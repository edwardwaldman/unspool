// Signed links and cookies fail closed: with no server secret configured, nothing verifies (no built-in default key),
// and with a secret, a forged or tampered value is refused. Offline, nothing real is called. Run with
//   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-register.mjs scripts/security-signing-test.mts
import assert from "node:assert/strict";

const SECRET_VARS = ["IP_HASH_SALT", "SUPABASE_SERVICE_ROLE_KEY", "JOB_SECRET"];
for (const v of SECRET_VARS) delete process.env[v];
const quietError = console.error;
console.error = () => {};

// 1. No secret: a token this code would have signed with the old default is refused, and so is a freshly issued one.
{
  const { newAnonToken, readAnonToken } = await import(`../src/lib/anon-token.ts?nokey`);
  const fresh = await newAnonToken();
  assert.equal(await readAnonToken(fresh.value), null, "unsigned token must not verify without a secret");
  const id = "283afdfd-027a-4c0f-bcc1-589802504c3a";
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("unspool-anon:unspool"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`anon:${id}`)));
  const forged = `${id}.${Buffer.from(mac.subarray(0, 18)).toString("base64url")}`;
  assert.equal(await readAnonToken(forged), null, "a token signed with the old built-in default must be refused");

  const { unsubscribeUrl, checkUnsubscribe } = await import(`../src/lib/unsubscribe.ts?nokey`);
  const u = new URL(unsubscribeUrl("someone@example.com"));
  assert.equal(u.searchParams.get("t"), "", "no signature is issued without a secret");
  assert.equal(checkUnsubscribe(u.searchParams.get("e"), u.searchParams.get("t")), null);
  const { createHmac } = await import("node:crypto");
  const oldKey = createHmac("sha256", "unspool").update("unspool:unsubscribe").digest();
  const oldSig = createHmac("sha256", oldKey).update("unsub:someone@example.com").digest("base64url").slice(0, 32);
  assert.equal(checkUnsubscribe(u.searchParams.get("e"), oldSig), null, "a link signed with the old built-in default must be refused");
}

// 2. With a secret: round trip works, tampering is refused.
{
  process.env.IP_HASH_SALT = "test-salt";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-test";
  const { newAnonToken, readAnonToken } = await import(`../src/lib/anon-token.ts?withkey`);
  const t = await newAnonToken();
  assert.equal(await readAnonToken(t.value), t.id);
  const [id, sig] = t.value.split(".");
  assert.equal(await readAnonToken(`${id}.${sig.slice(0, -1)}${sig.endsWith("A") ? "B" : "A"}`), null);
  assert.equal(await readAnonToken(`${crypto.randomUUID()}.${sig}`), null, "a signature can't be moved to another id");

  const { unsubscribeUrl, checkUnsubscribe } = await import(`../src/lib/unsubscribe.ts?withkey`);
  const u = new URL(unsubscribeUrl("Someone@Example.com"));
  assert.equal(checkUnsubscribe(u.searchParams.get("e"), u.searchParams.get("t")), "someone@example.com");
  const other = Buffer.from("victim@example.com").toString("base64url");
  assert.equal(checkUnsubscribe(other, u.searchParams.get("t")), null, "a signature can't be moved to another address");
}

console.error = quietError;
console.log("security-signing-test: all passed");
