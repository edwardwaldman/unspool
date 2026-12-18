"use client";

import Link from "next/link";
import type { AuthError, UserResponse } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabaseConfigured } from "@/lib/config";
import { markLinkRequested } from "@/lib/link-pending";
import { supabaseBrowser } from "../auth/supabase-browser";
import { openAuth } from "../auth/auth-store";
import { toast } from "../ui/toast";
import { PasswordInput } from "./password-input";
import { PASSWORD_HINT, passwordProblem, withTimeout } from "./password-rules";

/**
 * New password for the signed-in recovery session; no old password needed. `fromLink` (worked out on the server, see
 * lib/recovery-session.ts) says the session came from a reset link: any other signed-in session is offered one instead,
 * or Manage account, which asks for the current password.
 */
export function ResetPasswordForm({ fromLink }: { fromLink: boolean }) {
  const [email, setEmail] = useState<string | null | undefined>(supabaseConfigured ? undefined : null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [confirmErr, setConfirmErr] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) return;
    supabaseBrowser()
      .then((sb) => sb.auth.getUser() as Promise<UserResponse>)
      .then(({ data }) => setEmail(data.user?.email ?? null))
      .catch(() => setEmail(null));
  }, []);

  if (email === undefined) return <p className="mt-8 text-[14px] text-muted">Checking your link</p>;
  if (email === null) {
    return (
      <div className="mt-8 border-t border-line pt-6">
        <p className="text-[15px]">This reset link has expired or was already used.</p>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted">Log in and choose &ldquo;Forgot password&rdquo; to get a new one. Links expire in an hour.</p>
        <button type="button" onClick={() => openAuth("login", { next: "/reset" })} className="btn-primary mt-6 w-full py-3.5 text-[15px]">
          Log in
        </button>
      </div>
    );
  }
  if (!fromLink) return <NotFromResetLink email={email} />;
  if (done) {
    return (
      <div className="mt-8 border-t border-line pt-6">
        <p className="text-[15px]">Your password is changed.</p>
        <p className="mt-1 text-[13.5px] text-muted">You&apos;re signed in as {email}.</p>
        <Link href="/studio" className="btn-primary mt-6 w-full py-3.5 text-[15px]">
          Go to your Studio
        </Link>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const p = passwordProblem(password);
    const c = !p && confirm !== password ? "The two passwords don't match." : null;
    setPwErr(p);
    setConfirmErr(c);
    if (p || c) return;
    setBusy(true);
    try {
      const { error } = await withTimeout<UserResponse>((await supabaseBrowser()).auth.updateUser({ password }));
      setBusy(false);
      if (error) {
        if (error.code === "same_password") return setPwErr("Pick a password you haven't used here.");
        // Supabase asking for the current password or a fresh sign-in: this session is no longer a recent reset.
        if (error.code === "current_password_required" || error.code === "reauthentication_needed") return setErr(RESEND);
        return setErr(error.message);
      }
      setDone(true);
      toast("Password changed");
    } catch {
      setBusy(false);
      setErr("Couldn't reach the server, try again.");
    }
  };

  return (
    <form onSubmit={submit} className="mt-8 space-y-4 border-t border-line pt-6" noValidate>
      <p className="text-[13.5px] leading-relaxed text-muted">
        For <b className="font-semibold text-ink">{email}</b>. You don&apos;t need your old password.
      </p>
      <input type="email" value={email} autoComplete="username" readOnly hidden />
      <div>
        <PasswordInput
          label="New password"
          value={password}
          onChange={(v) => {
            setPassword(v);
            setPwErr(null);
          }}
          autoComplete="new-password"
          invalid={Boolean(pwErr)}
        />
        {pwErr && <p className="mt-2 text-[13px] text-coral">{pwErr}</p>}
        <p className="mt-2.5 text-[13px] leading-relaxed text-muted">{PASSWORD_HINT}</p>
      </div>
      <div>
        <PasswordInput
          label="Confirm new password"
          value={confirm}
          onChange={(v) => {
            setConfirm(v);
            setConfirmErr(null);
          }}
          autoComplete="new-password"
          invalid={Boolean(confirmErr)}
        />
        {confirmErr && <p className="mt-2 text-[13px] text-coral">{confirmErr}</p>}
      </div>
      {err && <p className="text-[13px] text-coral">{err}</p>}
      <button type="submit" disabled={busy} className="btn-primary w-full !border-thread !bg-thread py-3.5 text-[15px] !text-paper">
        {busy ? "Saving" : "Set new password"}
      </button>
    </form>
  );
}

const RESEND = "Your reset link has run out. Reload this page to email yourself a new one.";

/** Signed in, but not from a reset link: send one (it signs this browser in for the new password), or use Manage account. */
function NotFromResetLink({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const send = async () => {
    setErr(null);
    setBusy(true);
    try {
      markLinkRequested();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent("/reset")}`;
      const { error } = await withTimeout<{ error: AuthError | null }>((await supabaseBrowser()).auth.resetPasswordForEmail(email, { redirectTo }));
      if (error) setErr(error.message);
      else setSent(true);
    } catch {
      setErr("Couldn't reach the server, try again.");
    }
    setBusy(false);
  };
  return (
    <div className="mt-8 border-t border-line pt-6" data-testid="reset-needs-link">
      <p className="text-[15px]">This page sets a new password from a reset link.</p>
      <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
        You&apos;re signed in as <b className="font-semibold text-ink">{email}</b>. To change your password, open Manage account on your profile: it asks for your
        current one. Forgot it? We&apos;ll email you a reset link, and opening it brings you back here.
      </p>
      {sent ? (
        <p className="mt-4 rounded-[12px] bg-thread/[0.08] px-3.5 py-2.5 text-[13px] leading-relaxed text-thread" role="status">
          Check {email} for the link. It expires in an hour.
        </p>
      ) : (
        <button type="button" onClick={send} disabled={busy} className="btn-primary mt-6 w-full py-3.5 text-[15px] disabled:opacity-60">
          {busy ? "Sending" : "Email me a reset link"}
        </button>
      )}
      {err && <p className="mt-2 text-[13px] text-coral">{err}</p>}
      <Link href="/profile" className="mt-4 inline-flex min-h-[44px] items-center text-[14px] text-muted hover:text-ink">
        Go to your profile
      </Link>
    </div>
  );
}
