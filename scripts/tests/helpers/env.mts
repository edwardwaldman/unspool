// The environment every test runs in: made-up values only, so nothing can reach a real Supabase project, Stripe
// account or mail provider (scripts/tests/helpers/network.mts refuses every request anyway). Import it FIRST in a
// test file: several modules (lib/config.ts, lib/plans.ts) read the environment when they load.

const FAKE = {
  NEXT_PUBLIC_SUPABASE_URL: "https://supabase.test",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-test-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-test-key",
  STRIPE_SECRET_KEY: "sk_test_offline",
  STRIPE_ACCOUNT_ID: "acct_unspool_test",
  STRIPE_WEBHOOK_SECRET: "whsec_test_offline",
  NEXT_PUBLIC_SITE_URL: "https://www.unspool.test",
  JOB_SECRET: "job-secret-test",
  CRON_SECRET: "cron-secret-test",
  IP_HASH_SALT: "ip-salt-test",
  // A made-up owner, so no real address is needed (or written) anywhere in the tests.
  OWNER_EMAILS: "owner@unspool.test",
  NODE_ENV: "test",
};

// Anything that changes prices, limits or where mail and jobs go is unset: the tests check the built-in defaults.
const UNSET = [
  "RESEND_API_KEY",
  "STRIPE_TAX_CODE",
  "JOB_BASE_URL",
  "VERCEL_URL",
  "VERCEL_ENV",
  "VERCEL_PROJECT_PRODUCTION_URL",
  "FREE_REEL_INTERVAL_MIN",
  "FREE_REELS_PER_DAY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "ELEVENLABS_API_KEY",
  "INWORLD_API_KEY",
  "REPLICATE_API_TOKEN",
  "FAL_KEY",
];

for (const [k, v] of Object.entries(FAKE)) process.env[k] = v;
for (const k of UNSET) delete process.env[k];
for (const k of Object.keys(process.env)) if (/^(STRIPE_PRICE_|PRICE_)/.test(k)) delete process.env[k];

export const TEST_ENV = FAKE;
