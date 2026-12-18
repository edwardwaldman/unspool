"use client";

import type { OAuthResponse } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TERMS_COOKIE, TERMS_VERSION } from "@/lib/legal";
import { supabaseBrowser } from "./supabase-browser";

export type SocialProvider = "apple" | "google";
export const PROVIDER_NAME: Record<SocialProvider, string> = { apple: "Apple", google: "Google" };

/**
 * Start an Apple or Google sign-in. The notice under the buttons says continuing means agreeing to the Terms: the
 * cookie set here lets the auth callback record that agreement for an account created just now.
 */
export async function startSocialSignIn(provider: SocialProvider, redirectTo: string): Promise<OAuthResponse> {
  document.cookie = `${TERMS_COOKIE}=${TERMS_VERSION}; Max-Age=1800; Path=/; SameSite=Lax; Secure`;
  return (await supabaseBrowser()).auth.signInWithOAuth({ provider, options: { redirectTo } });
}

let appleCheck: Promise<boolean> | null = null;
/** The answer once it's in, so a sheet opened later in the same page load starts with it (no gap, no jump). */
let appleKnown: boolean | null = null;

/**
 * Whether Sign in with Apple is switched on in Supabase (Authentication > Sign In / Providers > Apple), asked once per
 * page load: null while still asking. The Apple button stays hidden until it is on, so nobody taps a button that
 * can't work, and it appears on its own the moment the provider is turned on, with no deploy.
 */
function useAppleState(): boolean | null {
  const [on, setOn] = useState<boolean | null>(appleKnown);
  useEffect(() => {
    let live = true;
    appleCheck ??= fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { external?: { apple?: boolean } } | null) => Boolean(s?.external?.apple))
      .catch(() => false)
      .then((v) => (appleKnown = v));
    void appleCheck.then((v) => live && setOn(v));
    return () => {
      live = false;
    };
  }, []);
  return on;
}

/** Whether Sign in with Apple is switched on (false while still asking). */
export function useAppleSignIn() {
  return useAppleState() === true;
}

/** Continue with Apple (once it's switched on) and Continue with Google, with the Terms notice that covers both. */
export function SocialButtons({ onPick, disabled = false, className = "" }: { onPick: (p: SocialProvider) => void; disabled?: boolean; className?: string }) {
  const state = useAppleState();
  const apple = state === true;
  return (
    <div className={className}>
      {/* While Supabase is still being asked, the Apple button's space is kept empty, so the button appears in place
          about a second later instead of pushing the whole sheet down (a 0.30 layout shift on /login on a phone). */}
      {state === null && <div aria-hidden className="mb-2.5 min-h-[56px]" data-testid="apple-sign-in-slot" />}
      {/* Apple's own look for its button: white with a black logo on a dark page, the same size as the others. */}
      {apple && (
        <button
          type="button"
          onClick={() => onPick("apple")}
          disabled={disabled}
          className="mb-2.5 flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full bg-white px-4 py-3.5 text-[17px] font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-50"
          data-testid="apple-sign-in"
        >
          <AppleLogo size={21} /> Continue with Apple
        </button>
      )}
      <button type="button" onClick={() => onPick("google")} disabled={disabled} className="btn-secondary min-h-[56px] w-full gap-3 py-3.5 text-[17px] font-semibold" data-testid="google-sign-in">
        <GoogleG size={22} /> Continue with Google
      </button>
      <p className="mt-2 text-center text-[12px] leading-snug text-muted">
        By continuing with {state !== false ? "Apple or Google" : "Google"}, you agree to our{" "}
        <Link href="/terms" target="_blank" className="text-ink underline underline-offset-2">Terms of Service</Link>, including the arbitration agreement and class action waiver, and our{" "}
        <Link href="/privacy" target="_blank" className="text-ink underline underline-offset-2">Privacy Policy</Link>.
      </p>
    </div>
  );
}

function AppleLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="currentColor">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

function GoogleG({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
