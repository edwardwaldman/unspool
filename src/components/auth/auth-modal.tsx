"use client";

import { ArrowLeft, Check, Eye, EyeOff, Search, X } from "lucide-react";
import Link from "next/link";
import { animate } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { supabaseConfigured, NEXT_COOKIE } from "@/lib/config";
import { inAppBrowser, type InAppBrowser } from "@/lib/device";
import { TERMS_VERSION } from "@/lib/legal";
import { markLinkRequested } from "@/lib/link-pending";
import type { AuthError, AuthOtpResponse, AuthResponse, AuthTokenResponsePassword, OAuthResponse } from "@supabase/supabase-js";
import { supabaseBrowser } from "./supabase-browser";
import { PROVIDER_NAME, SocialButtons, startSocialSignIn, useAppleSignIn, type SocialProvider } from "./social-sign-in";
import { track } from "../analytics/track";
import { fileLabel } from "../reel/accent";
import { toast } from "../ui/toast";
import { RESUME_PARAM, dropStashedFile, stashFile } from "../upload/file-stash";
import { WELCOME_FLAG } from "../studio/welcome-tour";
import { displayName, holdFile, isPromptFile, useHeldFile } from "../upload/upload-store";
import { closeAuth, openAuth, setAuthMode, useAuthModal } from "./auth-store";
import { emailRefusal, refusedByDatabase } from "./email-check";
import { markSignedIn } from "./use-session";
import { useDraft } from "../ui/use-draft";

const CODE_LENGTH = 6;
const RESEND_COOLDOWN_S = 30;
const MIN_PASSWORD = 8;
const emptyCode = () => Array<string>(CODE_LENGTH).fill("");
const TIMEOUT_MS = 15_000;
const UNREACHABLE = "Couldn't reach the server, try again.";

/** Never let the popup spin forever: give up on a Supabase call after 15 seconds. */
function withTimeout<T>(p: PromiseLike<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  invalid = false,
  shake = 0,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoComplete: string;
  /** Red border + ring while the password is the problem. */
  invalid?: boolean;
  /** Bump to replay the shake (once per failed submit). */
  shake?: number;
}) {
  const [show, setShow] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!shake || !box.current) return;
    const a = animate(box.current, { x: [0, -8, 8, -6, 6, -3, 3, 0] }, { duration: 0.4, ease: "easeInOut" });
    return () => a.stop();
  }, [shake]);
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div ref={box} className="relative mt-1.5">
        <input
          type={show ? "text" : "password"}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={invalid || undefined}
          className={`field w-full px-3.5 py-2.5 pr-11 text-[14px] ${invalid ? "!border-coral ring-1 ring-coral" : ""}`}
        />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
          {show ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
        </button>
      </div>
    </label>
  );
}

/** Six single-digit boxes: auto-advance, backspace to go back, paste or SMS/email autofill the whole code. */
function CodeInput({ value, onChange, onComplete, disabled }: { value: string[]; onChange: (v: string[]) => void; onComplete: (code: string) => void; disabled: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (i: number) => refs.current[Math.max(0, Math.min(CODE_LENGTH - 1, i))]?.focus();

  const fill = (from: number, digits: string) => {
    const next = [...value];
    for (let k = 0; k < digits.length && from + k < CODE_LENGTH; k++) next[from + k] = digits[k];
    onChange(next);
    const filled = next.findIndex((d) => !d);
    focus(filled === -1 ? CODE_LENGTH - 1 : filled);
    if (filled === -1) onComplete(next.join(""));
  };

  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
      {value.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          autoFocus={i === 0}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${i + 1}`}
          maxLength={i === 0 ? CODE_LENGTH : 1}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "");
            if (!digits) {
              const next = [...value];
              next[i] = "";
              onChange(next);
              return;
            }
            // One typed digit, or a whole autofilled code landing in one box.
            fill(i, digits.length > 1 && digits.length < CODE_LENGTH ? digits.slice(-1) : digits);
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !value[i] && i > 0) {
              e.preventDefault();
              const next = [...value];
              next[i - 1] = "";
              onChange(next);
              focus(i - 1);
            } else if (e.key === "ArrowLeft") focus(i - 1);
            else if (e.key === "ArrowRight") focus(i + 1);
          }}
          onPaste={(e) => {
            const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, CODE_LENGTH);
            if (!digits) return;
            e.preventDefault();
            fill(digits.length === CODE_LENGTH ? 0 : i, digits);
          }}
          className="field h-14 w-full min-w-0 text-center font-mono text-[22px] text-ink"
        />
      ))}
    </div>
  );
}

type AuthErr = { message: string; code?: string };

function friendly(e: AuthErr) {
  const m = e.message;
  if (e.code === "invalid_credentials" || /invalid login credentials/i.test(m)) return "Wrong email or password.";
  if (e.code === "user_already_exists" || e.code === "email_exists" || /already (registered|exists)/i.test(m))
    return "An account with this email already exists. Log in instead.";
  if (e.code === "email_not_confirmed" || /email not confirmed/i.test(m)) return "Confirm your email first: enter the code we sent you.";
  if (e.code === "otp_expired" || /token has expired|invalid (otp|token)|otp.*(expired|invalid)/i.test(m))
    return "That code is wrong or has expired. Check the latest email, or resend a new one.";
  const wait = /after (\d+) seconds?/i.exec(m);
  if (wait) return `Wait ${wait[1]} seconds before asking for another code.`;
  if (e.code === "over_email_send_rate_limit" || /email rate limit/i.test(m)) return "We've sent too many emails. Wait a few minutes and try again.";
  if (/rate limit|too many/i.test(m)) return "Too many attempts. Wait a minute and try again.";
  if (e.code === "weak_password" || /password should/i.test(m)) return `Pick a stronger password: at least ${MIN_PASSWORD} characters.`;
  if (e.code === "email_address_invalid" || /unable to validate email|invalid format/i.test(m)) return "That email doesn't look right.";
  if (/signups? not allowed/i.test(m)) return "Sign-ups are paused right now. Try again later.";
  const refused = refusedByDatabase(m);
  if (refused) return refused;
  if (/failed to fetch|network|timeout/i.test(m)) return UNREACHABLE;
  return m;
}

/**
 * The "enter the code from your email" step, kept for half an hour. Going to Mail to copy the code is exactly when an
 * iPhone closes a backgrounded tab; coming back used to land on the start of sign-up with the picked file gone.
 */
const PENDING_CODE = "unspool:pending-code";
/** Which email the code came in: a sign-up confirmation, or a log-in code ("Email me a code"). */
type CodeKind = "signup" | "email";
type PendingCode = { email: string; mode: "signup" | "login"; kind?: CodeKind; next: string | null; reason: string | null; at: number; resendAt: number };
function savePendingCode(p: PendingCode | null) {
  try {
    if (p) sessionStorage.setItem(PENDING_CODE, JSON.stringify(p));
    else sessionStorage.removeItem(PENDING_CODE);
  } catch {}
}
function readPendingCode(): PendingCode | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(PENDING_CODE) ?? "null") as PendingCode | null;
    return p && Date.now() - p.at < 30 * 60e3 ? p : null;
  } catch {
    return null;
  }
}

/** Supabase's answer to a log-in code for an address with no account: treated as sent, so the form never tells. */
const noAccount = (e: AuthErr) => /signups? not allowed for otp/i.test(e.message);
/** "Only request this after 42 seconds": a code went to this address moments ago, and it still works. */
const codeJustSent = (e: AuthErr) => /after \d+ seconds?/i.test(e.message);

const noSubscribe = () => () => {};
/** The app whose built-in browser this is (Instagram, Facebook, TikTok...), read in the browser only. */
function useInAppBrowser() {
  const ua = useSyncExternalStore(noSubscribe, () => navigator.userAgent, () => "");
  return inAppBrowser(ua);
}

const browserFor = (os: InAppBrowser["os"]) => (os === "iOS" ? "Safari" : os === "Android" ? "Chrome" : "Safari or Chrome");

/** Opens this page in Chrome from an Android app's browser, or on the plain address when Chrome isn't installed. */
function chromeIntent(l: Location) {
  return `intent://${l.host}${l.pathname}${l.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(l.href)};end`;
}

/**
 * Inside Instagram, Facebook, TikTok and other apps' browsers Google refuses to sign anyone in (and Apple often fails),
 * so the pop-up says so up front, leads with email (which keeps the picked file: it lives in this browser), and gives a
 * way out to a real browser for anyone who'd rather use Google.
 */
function InAppNotice({ app, os, apple, holdingFile }: InAppBrowser & { apple: boolean; holdingFile: boolean }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState<string | null>(null);
  const where = app ? `the ${app} app's browser` : "an app's built-in browser";
  const browser = browserFor(os);
  const copy = async () => {
    const href = window.location.href;
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
      setManual(null);
    } catch {
      // Some app browsers block the clipboard: show the address, selected, to copy by hand.
      setManual(href);
    }
  };
  return (
    <div className="mb-3 rounded-[16px] bg-paper px-4 py-3 text-[13px] leading-snug text-ink" role="note" data-testid="inapp-banner">
      <p>
        You&apos;re in {where}. {apple ? "Google and Apple sign-in don't" : "Google sign-in doesn't"} work here: use your email, or open Unspool in {browser}.
      </p>
      {os === "iOS" && <p className="mt-1.5 text-muted">Tap &bull;&bull;&bull; then Open in external browser.</p>}
      {holdingFile && <p className="mt-1.5 text-muted">Your file stays here: in another browser you&apos;d pick it again.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 font-semibold">
        <button type="button" onClick={() => void copy()} className="text-thread hover:underline" data-testid="inapp-copy">
          {copied ? "Link copied" : "Copy link"}
        </button>
        {os === "Android" && (
          <a href={chromeIntent(window.location)} className="text-thread hover:underline" data-testid="inapp-chrome">
            Open in Chrome
          </a>
        )}
      </div>
      {manual && (
        <input
          readOnly
          value={manual}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          aria-label="This page's address"
          className="field mt-2 w-full px-3 py-2 text-[12.5px]"
        />
      )}
    </div>
  );
}

/**
 * Sign up / log in popup. Sign-up is email + password, confirmed with a 6-digit code from the email,
 * so a visitor who picked a file never leaves the page. Google stays available (the picked file is
 * parked in IndexedDB across the redirect). Log-in is a password or a 6-digit code by email. In an app's built-in
 * browser (Instagram, Facebook, TikTok), where Google refuses to sign in, email comes first.
 */
export function AuthModal() {
  const { open, mode, next, onDone, reason } = useAuthModal();
  const file = useHeldFile();
  const inApp = useInAppBrowser();
  const apple = useAppleSignIn();
  const [step, setStep] = useState<"form" | "code">("form");
  const [codeKind, setCodeKind] = useState<CodeKind>("signup");
  const [email, setEmail] = useDraft("auth-email");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  // Unticked until they tick it: a pre-ticked box isn't consent (GDPR/PECR), and the privacy policy says opt-in.
  const [updates, setUpdates] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [offerLogin, setOfferLogin] = useState(false);
  // Password problems show under the password fields, in red, with a shake that replays on every failed submit.
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [code, setCode] = useState(emptyCode);
  const [codeEmail, setCodeEmail] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(0);

  // Tick the resend cooldown while it's running.
  useEffect(() => {
    if (step !== "code" || resendAt === 0) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= resendAt) clearInterval(t);
    }, 1000);
    return () => clearInterval(t);
  }, [step, resendAt]);

  // Back on the page after the phone closed it mid sign-up: reopen on the code step (the file comes back from the
  // browser's storage once they're in, see ResumeStashedUpload).
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const p = readPendingCode();
    if (!p || open) return;
    const t = window.setTimeout(() => {
      openAuth(p.mode, { next: p.next ?? undefined, reason: p.reason ?? undefined });
      setCodeKind(p.kind ?? "signup");
      setCodeEmail(p.email);
      setCode(emptyCode());
      setNow(Date.now());
      setResendAt(p.resendAt);
      setStep("code");
    }, 0);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!open) return null;
  const signup = mode === "signup";
  const cooldown = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const callback = (to?: string) => {
    const dest = to ?? next ?? window.location.pathname + window.location.search;
    // Also remember it in a cookie: if Supabase doesn't allow this exact return URL it falls back to the homepage
    // without ?next=, and /auth/callback then reads the cookie so people still land back where they were.
    document.cookie = `${NEXT_COOKIE}=${encodeURIComponent(dest)}; Max-Age=900; Path=/; SameSite=Lax; Secure`;
    markLinkRequested();
    return `${window.location.origin}/auth/callback?next=${encodeURIComponent(dest)}`;
  };

  const passwordFail = (text: string) => {
    setPwErr(text);
    setShake((n) => n + 1);
  };
  const editPassword = (set: (v: string) => void) => (v: string) => {
    set(v);
    setPwErr(null);
  };
  const fail = (e: AuthErr) => {
    if (e.code === "invalid_credentials" || /invalid login credentials/i.test(e.message)) return passwordFail("Wrong email or password");
    if (e.code === "weak_password" || /password should/i.test(e.message)) return passwordFail(`At least ${MIN_PASSWORD} characters`);
    const text = friendly(e);
    setErr(text);
    setOfferLogin(signup && /already exists/.test(text));
  };
  const clearErr = () => {
    setErr(null);
    setPwErr(null);
    setOfferLogin(false);
  };
  const switchMode = (m: "signup" | "login") => {
    clearErr();
    setStep("form");
    savePendingCode(null);
    setAuthMode(m);
  };
  const toCode = (to: string, kind: CodeKind = "signup") => {
    setCodeKind(kind);
    setCodeEmail(to);
    setCode(emptyCode());
    const t = Date.now();
    setNow(t);
    setResendAt(t + RESEND_COOLDOWN_S * 1000);
    setStep("code");
    savePendingCode({ email: to, mode, kind, next, reason, at: t, resendAt: t + RESEND_COOLDOWN_S * 1000 });
    // The picked file goes into the browser's storage too, so it survives the tab being closed while they're in Mail.
    if (file) void stashFile(file);
  };
  const dismiss = () => {
    if (signup) track("signup_closed");
    closeAuth();
    holdFile(null);
    savePendingCode(null);
    void dropStashedFile();
    setStep("form");
    setCode(emptyCode());
    clearErr();
  };

  /** A session exists: attach this browser's anonymous spools, close, and continue what the visitor was doing. */
  const finish = (user: { id: string; email?: string | null }, created: boolean) => {
    markSignedIn({ id: user.id, email: user.email ?? null });
    savePendingCode(null);
    // The file is still here in memory and is about to be uploaded in place: drop the stored copy, or it would be
    // uploaded a second time on the next page load. (After a reload there's no file in memory, and the stored copy
    // is what gets uploaded.)
    if (file) void dropStashedFile();
    track(created ? "signup_done" : "login");
    setPassword("");
    setConfirm("");
    setCode(emptyCode());
    setStep("form");
    clearErr();
    closeAuth();
    toast(created ? (file ? (isPromptFile(file) ? "Account created. Making your reels." : "Account created. Unspooling your file.") : "Account created") : "Signed in");
    const claim = fetch("/api/auth/claim", { method: "POST" }).catch(() => undefined);
    if (onDone) onDone();
    else void claim.then(() => window.location.reload());
  };

  const social = async (provider: SocialProvider) => {
    clearErr();
    setBusy(true);
    let to: string | undefined;
    if (file) {
      // The redirect drops in-memory state: park the file in IndexedDB and resume it on /?resume=1.
      const code = await stashFile(file);
      if (!code) {
        setBusy(false);
        return setErr(`Couldn't keep your file through ${PROVIDER_NAME[provider]} sign-in. Use email instead.`);
      }
      to = `/?${RESUME_PARAM}=${code}`;
    }
    track("auth_social", PROVIDER_NAME[provider]);
    try {
      const { error } = await withTimeout<OAuthResponse>(startSocialSignIn(provider, callback(to)));
      if (error) {
        fail(error);
        setBusy(false);
      }
    } catch {
      setErr(UNREACHABLE);
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearErr();
    const addr = email.trim();
    // Owner test sign-up: "1a" in the email and password boxes makes a throwaway account (the server only allows it
    // from the owner's device or network; for anyone else it falls through to the normal checks and fails them).
    if (signup && addr.toLowerCase() === "1a" && password === "1a") {
      setBusy(true);
      const res = await fetch("/api/owner/test-account", { method: "POST" }).catch(() => null);
      const b = res?.ok ? ((await res.json().catch(() => null)) as { email?: string; password?: string } | null) : null;
      if (b?.email && b.password) {
        const { data, error } = await (await supabaseBrowser()).auth.signInWithPassword({ email: b.email, password: b.password });
        setBusy(false);
        if (!error && data.user) return finish(data.user, true);
      }
      setBusy(false);
      return setErr("Enter a valid email.");
    }
    if (signup) {
      if (password.length < MIN_PASSWORD) return passwordFail(`At least ${MIN_PASSWORD} characters`);
      if (password !== confirm) return passwordFail("Passwords don't match");
    }
    setBusy(true);
    try {
      await (signup ? doSignup(addr) : doLogin(addr));
    } catch {
      setBusy(false);
      setErr(UNREACHABLE);
    }
  };

  const doSignup = async (addr: string) => {
    // Temporary inboxes can't make an account (the database refuses them too): say so before trying.
    const refusal = await emailRefusal(addr);
    if (refusal) {
      setBusy(false);
      return setErr(refusal);
    }
    const { data, error } = await withTimeout<AuthResponse>(
      (await supabaseBrowser()).auth.signUp({
        email: addr,
        password,
        options: { emailRedirectTo: callback(), data: { marketing_opt_in: updates, accepted_terms_at: new Date().toISOString(), terms_version: TERMS_VERSION } },
      }),
    );
    setBusy(false);
    if (error) return fail(error);
    // With "Confirm email" on, an already-registered address comes back with no identities and no error. It goes to the
    // same "check your email" step as a new address (the code step says to log in if they already have an account):
    // saying "this email already has an account" told anyone who typed an address whether it was signed up.
    if (data.user && data.user.identities?.length === 0) return toCode(addr);
    if (data.session && data.user) return finish(data.user, true);
    toCode(addr);
  };

  const doLogin = async (addr: string) => {
    const supabase = await supabaseBrowser();
    const { data, error } = await withTimeout<AuthTokenResponsePassword>(supabase.auth.signInWithPassword({ email: addr, password }));
    if (error && (error.code === "email_not_confirmed" || /email not confirmed/i.test(error.message))) {
      // Signed up earlier but never entered the code: send a fresh one and go straight to the code step.
      const { error: resendErr } = await withTimeout<AuthOtpResponse>(supabase.auth.resend({ type: "signup", email: addr }));
      setBusy(false);
      toCode(addr);
      if (resendErr) fail(resendErr);
      else setErr("Confirm your email first: we sent you a new code.");
      return;
    }
    setBusy(false);
    if (error) return fail(error);
    if (data.user) finish(data.user, false);
  };

  /** Ask Supabase for a log-in code. Never makes an account. True once there's a code to type (or seems to be). */
  const sendLoginCode = async (addr: string) => {
    const { error } = await withTimeout<AuthOtpResponse>(
      (await supabaseBrowser()).auth.signInWithOtp({ email: addr, options: { shouldCreateUser: false, emailRedirectTo: callback() } }),
    );
    // No account with this address, or a code went to it a moment ago: both carry on exactly like a fresh send, so the
    // form never tells anyone which addresses have accounts (and the earlier code still works).
    if (!error || noAccount(error) || codeJustSent(error)) return true;
    fail(error);
    return false;
  };

  /** "Email me a code": log in without a password (an account made with Google has none), typed in this window. */
  const emailCode = async () => {
    if (busy) return;
    clearErr();
    const addr = email.trim();
    if (!addr) return setErr("Enter your email first.");
    setBusy(true);
    try {
      const sent = await sendLoginCode(addr);
      setBusy(false);
      if (sent) toCode(addr, "email");
    } catch {
      setBusy(false);
      setErr(UNREACHABLE);
    }
  };

  const verify = async (token = code.join("")) => {
    if (busy) return;
    clearErr();
    if (!/^\d{6}$/.test(token)) return setErr("Enter all 6 digits.");
    setBusy(true);
    let res;
    try {
      // "email" checks both kinds of code Supabase sends for a log-in: the log-in code, or (for an account that never
      // confirmed its sign-up) a fresh sign-up code.
      res = await withTimeout<AuthResponse>((await supabaseBrowser()).auth.verifyOtp({ email: codeEmail, token, type: codeKind === "email" ? "email" : "signup" }));
    } catch {
      setBusy(false);
      return setErr(UNREACHABLE);
    }
    const { data, error } = res;
    setBusy(false);
    if (error) {
      // Confirming a sign-up whose domain was listed after the code was sent is refused by the database, which reaches
      // the browser only as a generic error: ask the check for the clear reason.
      if (/error confirming user|database error/i.test(error.message)) {
        const refusal = await emailRefusal(codeEmail);
        if (refusal) {
          setCode(emptyCode());
          return setErr(refusal);
        }
      }
      fail(error);
      setCode(emptyCode());
      return;
    }
    if (codeKind === "email") {
      if (data.session && data.user) return finish(data.user, false);
      return setErr("That didn't sign you in. Ask for a new code.");
    }
    // A brand-new account: Studio greets it with the welcome pop-up and tour.
    try {
      window.localStorage.setItem(WELCOME_FLAG, "1");
    } catch {
      // storage blocked: the server-side check still shows the tour on an empty Studio
    }
    if (data.session && data.user) return finish(data.user, true);
    // Confirmed but no session handed back: the password sign-in finishes the job.
    setAuthMode("login");
    setStep("form");
    setEmail(codeEmail);
    setErr("Email confirmed. Log in to continue.");
  };

  const resend = async () => {
    if (cooldown > 0 || busy) return;
    clearErr();
    let error;
    try {
      if (codeKind === "email") {
        if (!(await sendLoginCode(codeEmail))) return;
      } else ({ error } = await withTimeout<AuthOtpResponse>((await supabaseBrowser()).auth.resend({ type: "signup", email: codeEmail, options: { emailRedirectTo: callback() } })));
    } catch {
      return setErr(UNREACHABLE);
    }
    if (error) return fail(error);
    const t = Date.now();
    setNow(t);
    setResendAt(t + RESEND_COOLDOWN_S * 1000);
    setCode(emptyCode());
    toast("New code sent");
  };

  const forgot = async () => {
    if (!email.trim()) return setErr("Enter your email first.");
    let error;
    try {
      ({ error } = await withTimeout<{ error: AuthError | null }>((await supabaseBrowser()).auth.resetPasswordForEmail(email.trim(), { redirectTo: callback("/profile?reset=1") })));
    } catch {
      return setErr(UNREACHABLE);
    }
    if (error) fail(error);
    else toast("Password reset link sent. Check your email.", 4000);
  };

  const heading = step === "code" ? "Check your email" : signup ? (file ? "Create your free account to start" : "Create your account") : file ? "Log in to start" : "Welcome back";
  const errorBlock = err && (
    <p className="text-[13px] text-coral" role="alert">
      {err}
      {offerLogin && (
        <>
          {" "}
          <button type="button" onClick={() => switchMode("login")} className="text-thread underline underline-offset-2">
            Log in
          </button>
        </>
      )}
    </p>
  );

  const emailForm = (
    <form onSubmit={submit} noValidate className="space-y-3">
      <label className="block">
        <span className="label">Email</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email"
          autoComplete="email"
          className="field mt-1.5 w-full px-3.5 py-2.5 text-[14px]"
        />
      </label>
      <PasswordField
        label="Password"
        value={password}
        onChange={editPassword(setPassword)}
        invalid={Boolean(pwErr)}
        shake={shake}
        placeholder="Enter your password"
        autoComplete={signup ? "new-password" : "current-password"}
      />
      {signup ? (
        <>
          {/* Asked for only once they've started a password, so the form starts short. */}
          {(password || confirm) && (
          <div className="animate-[term-in_.25s_ease-out]">
          <PasswordField
            label="Confirm password"
            value={confirm}
            onChange={editPassword(setConfirm)}
            invalid={Boolean(pwErr)}
            shake={shake}
            placeholder="Re-enter your password"
            autoComplete="new-password"
          />
          </div>
          )}
          {pwErr && (
            <p className="-mt-1 text-[13px] text-coral" role="alert">
              {pwErr}
            </p>
          )}
          <label className="flex items-start gap-2.5 text-[12.5px] leading-snug text-muted">
            <input type="checkbox" checked={updates} onChange={(e) => setUpdates(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--thread)]" />
            <span>Send me occasional product updates. Optional.</span>
          </label>
        </>
      ) : (
        <>
          {pwErr && (
            <p className="-mt-1 text-[13px] text-coral" role="alert">
              {pwErr}
            </p>
          )}
          <button type="button" onClick={forgot} className="text-[13px] text-muted hover:text-ink">
            Forgot password?
          </button>
        </>
      )}
      {errorBlock}
      <button type="submit" disabled={busy} className="btn-primary w-full py-3 text-[14.5px]">
        {busy ? "One moment" : signup ? "Create account" : "Log in"}
      </button>
      {!signup && (
        <button type="button" onClick={() => void emailCode()} disabled={busy} className="btn-secondary w-full py-3 text-[14.5px]" data-testid="email-code-login">
          Email me a code instead
        </button>
      )}
      {signup && (
        <p className="text-center text-[12px] leading-snug text-muted">
          By creating an account, you agree to our{" "}
          <Link href="/terms" target="_blank" className="text-ink underline underline-offset-2">Terms of Service</Link>, including the arbitration agreement and class action waiver, and our{" "}
          <Link href="/privacy" target="_blank" className="text-ink underline underline-offset-2">Privacy Policy</Link>.
        </p>
      )}
    </form>
  );

  return (
    <div data-auth-modal className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      {/* Tapping outside never closes it: a stray tap lost what was typed (and the code step). Only the X closes it. */}
      <div className="absolute inset-0 bg-paper/80" />
      <div role="dialog" aria-modal aria-label={heading} className="relative max-h-[88dvh] w-full max-w-[440px] overflow-y-auto overscroll-contain rounded-[28px] bg-surface px-6 pb-8 shadow-[0_24px_80px_rgba(0,0,0,.55)] [mask-image:linear-gradient(#000,#000_calc(100%-22px),transparent)] sm:px-9">
        {/* The heading and close stay at the top on short screens while the form scrolls under them */}
        <div className="sticky top-0 z-10 -mx-6 mb-1 bg-surface px-6 pb-3 pt-7 sm:-mx-9 sm:px-9">
          <button type="button" onClick={dismiss} aria-label="Close" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-paper text-muted hover:text-ink">
            <X size={18} strokeWidth={1.5} />
          </button>
          <h2 className="px-8 text-center font-display text-[23px] leading-tight sm:text-[26px]">{heading}</h2>
          {reason && <p className="mt-1.5 px-6 text-center text-[13.5px] leading-snug text-muted" data-testid="auth-reason">{reason}</p>}
        </div>

        {file && (
          <div className="mb-3 flex items-center gap-3 rounded-[16px] bg-paper px-3 py-2" data-testid="file-chip">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-thread font-mono text-[9px] text-thread" aria-hidden>
              {/* A typed topic gets a search mark ("TOPIC" didn't fit the little box); files show their type. */}
              {isPromptFile(file) ? <Search size={14} strokeWidth={2.2} /> : fileLabel(file.name.split(".").pop() ?? "")}
            </span>
            {/* Not "ready": nothing is made until they're signed in. It starts the moment they are. */}
            <span className="min-w-0 flex-1 truncate text-[13.5px] text-ink">
              {displayName(file)} <span className="text-muted">starts as soon as you&apos;re in</span>
            </span>
            <Check size={15} strokeWidth={2} className="hidden shrink-0 text-thread sm:block" aria-hidden />
          </div>
        )}


        {!supabaseConfigured ? (
          <div className="mt-5 rounded-[18px] bg-paper p-4 text-center text-[14.5px]" role="alert">
            Sign-up is temporarily unavailable. Please try again in a little while.
          </div>
        ) : step === "code" ? (
          <>
            <p className="mt-1.5 text-center text-[14px] text-muted">
              We sent a 6-digit code to <span className="text-ink">{codeEmail}</span>
            </p>
            {codeKind === "email" ? (
              <p className="mt-1 text-center text-[12.5px] text-muted">No code? Check the address, or create an account.</p>
            ) : (
              signup && <p className="mt-1 text-center text-[12.5px] text-muted">No code? If this email already has an account, log in instead.</p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void verify();
              }}
              className="mt-6 space-y-4"
            >
              <CodeInput value={code} onChange={setCode} onComplete={(c) => void verify(c)} disabled={busy} />
              {errorBlock}
              <button type="submit" disabled={busy} className="btn-primary w-full py-3 text-[14.5px]">
                {busy ? "Checking" : "Verify"}
              </button>
            </form>
            <div className="mt-4 flex items-center justify-between text-[13px]">
              <button
                type="button"
                onClick={() => {
                  clearErr();
                  setStep("form");
                }}
                className="flex items-center gap-1.5 text-muted hover:text-ink"
              >
                <ArrowLeft size={14} strokeWidth={1.5} /> Use a different email
              </button>
              <button type="button" onClick={resend} disabled={cooldown > 0} className="text-thread hover:underline disabled:text-muted disabled:no-underline">
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
            </div>
            <p className="mt-4 text-center text-[12px] text-muted">Not there in a minute? Check spam or promotions.</p>
          </>
        ) : (
          <>
            {inApp && <InAppNotice {...inApp} apple={apple} holdingFile={Boolean(file)} />}
            <p className="mt-1 text-center text-[13.5px] text-muted">
              {signup ? "Already have an account? " : "New to Unspool? "}
              <button type="button" onClick={() => switchMode(signup ? "login" : "signup")} className="text-thread hover:underline">
                {signup ? "Log in instead" : "Create an account"}
              </button>
            </p>

            {inApp ? (
              <>
                {/* In an app's browser Google refuses to sign in, and email keeps the picked file in this browser: email first. */}
                <div className="mt-5">{emailForm}</div>
                <div className="label my-3.5 flex items-center gap-3 !text-[10px]">
                  <div className="h-px flex-1 rounded-full bg-white/[0.06]" /> Or <div className="h-px flex-1 rounded-full bg-white/[0.06]" />
                </div>
                <p className="mb-2.5 text-center text-[12.5px] leading-snug text-muted" data-testid="inapp-social-note">
                  {!signup && "Signed up with Google? Use Email me a code above. "}
                  These don&apos;t work inside {inApp.app ? `the ${inApp.app} app` : "this app"}: open Unspool in {browserFor(inApp.os)} first.
                </p>
                <SocialButtons onPick={social} disabled={busy} />
              </>
            ) : (
              <>
                {/* The quickest ways in, so the biggest buttons (Apple appears once it's switched on in Supabase) */}
                <SocialButtons className="mt-5" onPick={social} disabled={busy} />
                <div className="label my-3.5 flex items-center gap-3 !text-[10px]">
                  <div className="h-px flex-1 rounded-full bg-white/[0.06]" /> Or with email <div className="h-px flex-1 rounded-full bg-white/[0.06]" />
                </div>
                {emailForm}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
