# Tests

Offline `node:test` tests for the logic that must not break: prices and plans, entitlements and credits, the trial
and checkout emails, the A/B results maths, the email layout, the reel normalizer, billing webhooks, and the API
route handlers' 401/403/404/400 answers. GitHub Actions runs them on every pull request
(`.github/workflows/tests.yml`), together with the older `scripts/*-test.mts` checks.

Run them all:

```sh
node --experimental-transform-types --experimental-test-module-mocks --no-warnings \
  --import ./scripts/lib/test-register.mjs --test "scripts/tests/**/*.test.mts"
```

One file: pass its path instead of the glob.

## Nothing real is called

- `helpers/env.mts` sets made-up environment values (Supabase at `https://supabase.test`, `sk_test_offline`, a fake
  owner address) and unsets anything that changes prices or limits.
- `helpers/network.mts` replaces the global `fetch` with one that refuses every request.
- `helpers/app.mts` mocks `lib/supabase/admin.ts` with a real supabase-js client served by `helpers/fake-supabase.mts`
  (an in-memory PostgREST plus the auth admin user endpoints), the `stripe` package with `helpers/fake-stripe.mts`,
  sending in `lib/email.ts`, and `getViewer` in `lib/viewer.ts` (set who is asking with `actAs(signedIn(...))`).

## Writing a test

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { actAs, params, profileRow, request, signedIn, src, supabase, uuid } from "./helpers/app.mts";

// Load app code after the helpers: a module mock only applies to modules loaded after it.
const { POST } = await import(src("app/api/documents/[id]/stop/route.ts"));

test("another account gets 404", async () => {
  const doc = uuid();
  supabase.insert("documents", { id: doc, user_id: uuid(), status: "scripting" });
  actAs(signedIn(profileRow({ id: uuid() })));
  assert.equal((await POST(request(`/api/documents/${doc}/stop`, { method: "POST" }), params({ id: doc }))).status, 404);
});
```

Pure modules (no database, Stripe or email) can be imported statically after `import "./helpers/env.mts"`.
