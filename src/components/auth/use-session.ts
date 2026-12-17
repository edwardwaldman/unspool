"use client";

import { useSyncExternalStore } from "react";
import { supabaseConfigured } from "@/lib/config";
import { hasSessionCookie } from "./session-cookie";
import { supabaseBrowser, whenSupabaseLoaded } from "./supabase-browser";

// One shared view of "who is signed in" for every client component.
// null = still checking; false = signed out; object = signed in.
export type SessionUser = { id: string; email: string | null };
type State = SessionUser | false | null;

let state: State = null;
let started = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function set(next: State) {
  const same =
    next === state || (next && state && next.id === state.id && next.email === state.email);
  if (same) return;
  state = next;
  emit();
}

let listening = false;
function listen(supabase: Awaited<ReturnType<typeof supabaseBrowser>>) {
  if (listening) return;
  listening = true;
  supabase.auth.onAuthStateChange((_event: string, session: { user: { id: string; email?: string } } | null) => {
    set(session?.user ? { id: session.user.id, email: session.user.email ?? null } : false);
  });
}

const hasSession = () => {
  try {
    return hasSessionCookie(document.cookie);
  } catch {
    return true;
  }
};

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (!supabaseConfigured) {
    set(false);
    return;
  }
  // Whatever loads the auth library (this check, a sign-in, an upload), its sign-in and sign-out events land here.
  whenSupabaseLoaded(listen);
  // No session cookie: signed out, known without the library. It was downloaded and run on every page for every
  // visitor just to say so (~250 KB, one of the longest tasks after the page loads); a sign-in loads it when needed.
  if (!hasSession()) {
    set(false);
    // Signed in from another tab meanwhile: the cookie is there when this tab is looked at again, so check it then.
    const back = () => {
      if (document.visibilityState !== "visible" || !hasSession()) return;
      document.removeEventListener("visibilitychange", back);
      check();
    };
    document.addEventListener("visibilitychange", back);
    return;
  }
  check();
}

/** Who the session cookie belongs to, asked of the auth library (loaded on demand, after the page has hydrated). */
function check() {
  supabaseBrowser()
    .then((supabase) => supabase.auth.getUser())
    .then(({ data }: { data: { user: { id: string; email?: string } | null } }) =>
      set(data.user ? { id: data.user.id, email: data.user.email ?? null } : false),
    )
    .catch(() => set(false));
}

/** Ask again who's signed in (back on a tab left open for days: the login may have ended meanwhile). */
export function recheckSession() {
  if (!started || !supabaseConfigured) return;
  // The session cookie is gone (signed out in another tab, or it expired): signed out, nothing to ask.
  if (!hasSession()) {
    set(false);
    return;
  }
  supabaseBrowser()
    .then((supabase) => supabase.auth.getUser())
    .then(({ data }: { data: { user: { id: string; email?: string } | null } }) => set(data.user ? { id: data.user.id, email: data.user.email ?? null } : false))
    .catch(() => undefined);
}

/** Mark the session as signed in right away (e.g. after a password sign-in), before the listener fires. */
export function markSignedIn(user: SessionUser) {
  set(user);
}

export function getSessionUser(): State {
  return state;
}

export function useSessionUser(): State {
  return useSyncExternalStore(
    (cb) => {
      start();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => null,
  );
}
