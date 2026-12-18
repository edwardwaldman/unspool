// The offline app for tests that load server code: fake environment, no network, and node:test module mocks for the
// service-role Supabase client (lib/supabase/admin.ts, answered by an in-memory PostgREST), the signed-in viewer
// (lib/viewer.ts getViewer), Stripe (the "stripe" package) and Resend (lib/email.ts).
//
// Import this module statically, then load app code with `await import(...)`: a module mock only applies to modules
// loaded after it, and static imports are all loaded before any code in the test file runs.
import "./env.mts";
import "./network.mts";
import { mock } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { FakeSupabase, type Row } from "./fake-supabase.mts";
import { FakeStripe, stripeState } from "./fake-stripe.mts";

export { stripeState };
export type { Row };

/** The file URL of a module under src/, as the module mocks key it. */
export const src = (path: string) => new URL(`../../../src/${path}`, import.meta.url).href;

// ---- Supabase (service role): the real supabase-js client, talking to an in-memory server ----
export const supabase = new FakeSupabase();
// Rate limits always have room unless a test says otherwise.
supabase.rpcs.set("claim_rate", () => true);
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: supabase.fetch },
});
mock.module(src("lib/supabase/admin.ts"), { namedExports: { adminClient: () => admin } });

// ---- Stripe ----
/** The "stripe" mock: a test that needs the real SDK (offline webhook signatures) restores it before loading app code. */
export const stripeMock = mock.module("stripe", { defaultExport: FakeStripe });

// ---- Resend (lib/email.ts): the layout functions stay real, sending is recorded ----
export const mail = {
  configured: true,
  sent: [] as { to: string; subject: string; text: string; html: string; unsubscribe?: string; at?: Date }[],
  cancelled: [] as string[],
  /** Set to make the next sends fail with this message. */
  failWith: null as string | null,
  reset() {
    this.configured = true;
    this.sent = [];
    this.cancelled = [];
    this.failWith = null;
  },
};
const realEmail = await import(src("lib/email.ts"));
mock.module(src("lib/email.ts"), {
  namedExports: {
    ...realEmail,
    emailConfigured: () => mail.configured,
    sendEmail: async (m: (typeof mail.sent)[number]) => {
      if (mail.failWith) return mail.failWith;
      mail.sent.push(m);
      return null;
    },
    sendTracked: async (m: (typeof mail.sent)[number], at?: Date) => {
      if (mail.failWith) return { error: mail.failWith };
      mail.sent.push({ ...m, at });
      return { id: `em_${mail.sent.length}` };
    },
    cancelScheduled: async (id: string) => {
      mail.cancelled.push(id);
      return null;
    },
    sendBatch: async (mails: (typeof mail.sent)[number][]) => {
      mail.sent.push(...mails);
      return { sent: mails.length, errors: [] };
    },
  },
});

// ---- The viewer: who is asking, set per test with actAs() ----
const realViewer = await import(src("lib/viewer.ts"));
type Viewer = Awaited<ReturnType<typeof realViewer.getViewer>>;
type Profile = NonNullable<Viewer["profile"]>;
let current: Viewer;
mock.module(src("lib/viewer.ts"), { namedExports: { ...realViewer, getViewer: async () => current } });

/** A signed-out visitor (optionally with the anonymous-preview cookie's token). */
export function signedOut(anonToken: string | null = null): Viewer {
  return { userId: null, email: null, profile: null, anonToken, subscribed: false, isOwner: false, realUserId: null, realEmail: null, ownerUnlimited: false, ownerView: null };
}

/** A profile row as the profiles table holds it (free, no subscription) with these changes. */
export function profileRow(changes: Partial<Profile> & { id: string }): Profile {
  return { email: `${changes.id.slice(0, 8)}@example.test`, plan: "free", stripe_customer_id: null, stripe_subscription_id: null, subscription_status: null, current_period_end: null, tier: null, current_period_start: null, trial_used: false, comp_tier: null, ...changes };
}

/** A signed-in account. `owner` makes it the verified site owner (as getViewer decides after checking Supabase Auth). */
export function signedIn(profile: Profile, opts: { owner?: boolean } = {}): Viewer {
  const owner = Boolean(opts.owner);
  return {
    userId: profile.id,
    email: profile.email,
    profile,
    anonToken: null,
    subscribed: realViewer.isSubscribed(profile),
    isOwner: owner,
    realUserId: profile.id,
    realEmail: profile.email,
    ownerUnlimited: owner && realViewer.ownerUnlimited(profile),
    ownerView: null,
  };
}

export function actAs(v: Viewer) {
  current = v;
}
actAs(signedOut());

// ---- Requests ----
const jar = () => ((globalThis as { __jar?: Map<string, string> }).__jar ??= new Map());

/** Fresh request state: no cookies, the given headers, nothing queued for after(). */
export function newRequestState(headers: HeadersInit = {}) {
  jar().clear();
  (globalThis as { __headers?: Headers }).__headers = new Headers(headers);
  (globalThis as { __afterCallbacks?: unknown[] }).__afterCallbacks = [];
}

export function request(path: string, init: RequestInit & { json?: unknown } = {}) {
  const { json, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (json !== undefined) headers.set("content-type", "application/json");
  newRequestState(headers);
  return new Request(`https://www.unspool.test${path}`, { ...rest, headers, body: json !== undefined ? JSON.stringify(json) : rest.body });
}

/** The second argument Next passes a dynamic route handler. */
export const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });

export async function body(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { text };
  }
}

export const uuid = () => crypto.randomUUID();
