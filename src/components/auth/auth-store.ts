"use client";

import { useSyncExternalStore } from "react";
import { track } from "../analytics/track";
import { supabaseBrowser } from "./supabase-browser";

export type AuthMode = "signup" | "login";
type State = { open: boolean; mode: AuthMode; next: string | null; onDone: (() => void) | null; /** Why it opened, shown under the heading. */ reason: string | null };

let state: State = { open: false, mode: "signup", next: null, onDone: null, reason: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Open the auth popup. `onDone` runs after an in-place sign-in (password); OAuth/email links redirect to `next`. */
export function openAuth(mode: AuthMode, opts: { next?: string; onDone?: () => void; reason?: string } = {}) {
  state = { open: true, mode, next: opts.next ?? null, onDone: opts.onDone ?? null, reason: opts.reason ?? null };
  track(mode === "signup" ? "signup_shown" : "login_shown");
  emit();
  // Signing in needs the auth library, which a signed-out page no longer loads up front: fetch it while the popup opens
  // and the visitor types, so "Continue with Google" or "Sign up" doesn't wait for it.
  void supabaseBrowser().catch(() => undefined);
}
export function setAuthMode(mode: AuthMode) {
  state = { ...state, mode };
  emit();
}
export function closeAuth() {
  state = { ...state, open: false };
  emit();
}
export function useAuthModal() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
}
