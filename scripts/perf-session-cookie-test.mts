// Which cookie strings count as "this browser may hold a Supabase session" (src/components/auth/session-cookie.ts).
// Without one, the session hook says "signed out" without downloading the auth library, so a cookie the library
// would read as a session must never be missed. Run:
//   node --experimental-strip-types --no-warnings scripts/perf-session-cookie-test.mts
import assert from "node:assert/strict";
import { hasSessionCookie } from "../src/components/auth/session-cookie.ts";

const cases: [string, boolean, string][] = [
  ["", false, "no cookies at all"],
  ["unspool_anon=abc; ph_seen=1", false, "only the site's own cookies"],
  ["sb-abcdefghijklmnopqrst-auth-token=base64-eyJhY2Nlc3NfdG9rZW4iOiJ4In0", true, "a whole session cookie"],
  ["a=1; sb-abcdefghijklmnopqrst-auth-token.0=base64-eyJh; sb-abcdefghijklmnopqrst-auth-token.1=Ig", true, "a session split in chunks"],
  ["sb-abcdefghijklmnopqrst-auth-token.1=Ig", true, "only a later chunk left"],
  ["a=1;sb-abcdefghijklmnopqrst-auth-token=x", true, "no space after the semicolon"],
  ["sb-auth-auth-token=x", true, "a custom auth domain (project name 'auth')"],
  ["sb-abcdefghijklmnopqrst-auth-token=", true, "an empty value (the library checks it, as before)"],
  ["sb-abcdefghijklmnopqrst-auth-token-code-verifier=abc", false, "a sign-in verifier alone is not a session"],
  ["xsb-abcdefghijklmnopqrst-auth-token=x", false, "a name that only ends like one"],
  ["note=sb-abcdefghijklmnopqrst-auth-token=x", false, "the name inside another cookie's value"],
];

let failed = 0;
for (const [cookie, want, what] of cases) {
  const got = hasSessionCookie(cookie);
  try {
    assert.equal(got, want);
    console.log(`ok   ${what}`);
  } catch {
    failed++;
    console.log(`FAIL ${what}: got ${got}, want ${want} (${JSON.stringify(cookie)})`);
  }
}
if (failed) {
  console.error(`${failed} of ${cases.length} failed`);
  process.exit(1);
}
console.log(`All ${cases.length} cookie cases pass`);
