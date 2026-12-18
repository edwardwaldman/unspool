"use client";

import type { createClient } from "@/lib/supabase/client";

type BrowserClient = ReturnType<typeof createClient>;

let loading: Promise<BrowserClient> | null = null;
let loaded: BrowserClient | null = null;
const waiting = new Set<(client: BrowserClient) => void>();

/**
 * The browser Supabase client, loaded on demand. Every caller is async (a sign-in, an upload, the
 * session check after mount), so the ~250 KB auth library stays out of the first JavaScript a page
 * needs to paint and hydrate, and is fetched right after instead (only when there is a session to
 * check: see use-session.ts).
 */
export function supabaseBrowser(): Promise<BrowserClient> {
  loading ??= import("@/lib/supabase/client").then(
    (m) => {
      const client = m.createClient();
      loaded = client;
      for (const f of waiting) {
        try {
          f(client);
        } catch (err) {
          console.error("supabase: a listener failed", err);
        }
      }
      waiting.clear();
      return client;
    },
    (err: unknown) => {
      // A chunk that failed to download (a flaky connection) is fetched again by the next caller.
      loading = null;
      throw err;
    },
  );
  return loading;
}

/** Runs `f` with the client once something on the page has loaded it (now, if it already has), without loading it. */
export function whenSupabaseLoaded(f: (client: BrowserClient) => void) {
  if (loaded) f(loaded);
  else waiting.add(f);
}
