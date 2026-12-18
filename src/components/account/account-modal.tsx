"use client";

import { signOutHere } from "../auth/leave-device";
import { markLinkRequested } from "@/lib/link-pending";
import Link from "next/link";
import type { AuthError, AuthTokenResponsePassword, UserResponse } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { supabaseBrowser } from "../auth/supabase-browser";
import { openAuth } from "../auth/auth-store";
import { toast } from "../ui/toast";
import { checkEmail, refusedByDatabase } from "../auth/email-check";
import { accountFocus, closeAccount, useAccountModal } from "./account-store";
import { PasswordInput } from "./password-input";
import { PASSWORD_HINT, passwordProblem, withTimeout } from "./password-rules";

export type AccountInfo = {
  email: string | null;
  plan: string;
  tier: "free" | "plus" | "pro" | "ultra";
  /** Short account ID to quote to support. */
  accountId: string;
  name: string;
  provider: string;
  hasPassword: boolean;
  hasBilling: boolean;
};

const UNREACHABLE = "Couldn't reach the server, try again.";
const fieldLabel = "font-mono text-[11px] uppercase tracking-[0.14em] text-muted";
const helper = "mt-2.5 text-[13px] leading-relaxed text-muted";
const callback = (next: string) => {
  markLinkRequested();
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
};

/** The Manage account popup. Mounted once in AppShell; open it with openAccount(). */
export function AccountModal() {
  const open = useAccountModal();
  // Kept mounted while it animates out
  return <AnimatePresence>{open && <AccountDialog key="account" />}</AnimatePresence>;
}

function AccountDialog() {
  const [info, setInfo] = useState<AccountInfo | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeAccount();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    let live = true;
    fetch("/api/account")
      .then(async (r) => {
        const b = await r.json().catch(() => ({}));
        if (!live) return;
        if (r.ok) return setInfo(b as AccountInfo);
        if (b.code === "auth") {
          closeAccount();
          return openAuth("login");
        }
        setLoadErr(b.error ?? "Couldn't load your account.");
      })
      .catch(() => live && setLoadErr(UNREACHABLE));
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <motion.div className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" onClick={closeAccount} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
      {/* A centred pop-up card that settles in with a soft spring, on phones too. */}
      <motion.div
        role="dialog"
        aria-modal
        aria-labelledby="account-title"
        initial={{ opacity: 0, y: 24, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.96, transition: { duration: 0.18 } }}
        transition={{ type: "spring", stiffness: 380, damping: 34, mass: 0.9 }}
        className="relative max-h-[86dvh] w-full max-w-[494px] overflow-y-auto overscroll-contain rounded-[28px] bg-paper px-5 font-sans text-ink shadow-[0_24px_80px_rgba(0,0,0,.55)] sm:px-7"
      >
        {/* The header stays put while the rest moves under it */}
        <div className="sticky top-0 z-10 -mx-5 flex items-start justify-between gap-4 bg-paper px-5 pb-3 pt-5 sm:-mx-7 sm:px-7 sm:pt-6">
          <div className="min-w-0">
            <h2 id="account-title" className="font-display text-[28px] leading-[1.05] text-ink">
              Manage account
            </h2>
            <p className="mt-1 text-[13.5px] text-muted">
              {info ? (
                <>
                  Current plan: <span className="text-thread">{info.plan}</span>
                  <span className="mt-0.5 block font-mono text-[12px] text-muted/80">Account ID {info.accountId}</span>
                </>
              ) : loadErr ? (
                <span className="text-coral">{loadErr}</span>
              ) : (
                "Loading your account"
              )}
            </p>
          </div>
          <button type="button" onClick={closeAccount} aria-label="Close" className="-mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-muted hover:text-ink">
            <X size={18} strokeWidth={2} aria-hidden />
          </button>
        </div>

        {info?.email && <AccountSections info={info} email={info.email} />}
        {info && <ScrollToFocus />}
        {/* The footer stays at the bottom while the middle scrolls */}
        <div className="sticky bottom-0 z-10 -mx-5 mt-6 bg-paper px-5 pb-5 pt-3 shadow-[0_-10px_20px_-12px_rgba(0,0,0,.6)] sm:-mx-7 sm:px-7">
          <button type="button" onClick={closeAccount} className="min-h-[48px] w-full rounded-full bg-surface text-[15px] font-semibold text-ink hover:opacity-90" data-testid="account-done">
            Done
          </button>
        </div>
      </motion.div>
    </div>
  );
}

/**
 * Name up top, then Email, Password and Delete as rows that open in place, so the card stays short and nothing
 * scrolls inside it unless a row is open. Opened from the menu's "Delete account", that row starts open.
 */
function AccountSections({ info, email }: { info: AccountInfo; email: string }) {
  const [open, setOpen] = useState<string | null>(accountFocus() === "delete" ? "delete" : null);
  const toggle = (k: string) => setOpen((o) => (o === k ? null : k));
  return (
    <>
      <NameSection initial={info.name} />
      <div className="mt-6 space-y-2">
        <Fold id="email" title="Email" value={email} open={open === "email"} onToggle={() => toggle("email")}>
          <EmailSection email={email} />
        </Fold>
        <Fold id="password" title="Password" value="Change or reset" open={open === "password"} onToggle={() => toggle("password")}>
          <PasswordSection email={email} />
        </Fold>
        <Fold id="delete" title="Delete account" value="Permanent" danger open={open === "delete"} onToggle={() => toggle("delete")}>
          <DangerZone />
        </Fold>
      </div>
      <SubscriptionLink info={info} />
    </>
  );
}

/** One row that opens in place with a smooth height animation. */
function Fold({ id, title, value, open, onToggle, danger = false, children }: { id: string; title: string; value: string; open: boolean; onToggle: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[20px] bg-surface" data-testid={`fold-${id}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-4 text-left">
        <span className={`shrink-0 text-[15.5px] font-medium ${danger ? "text-coral" : "text-ink"}`}>{title}</span>
        <span className="min-w-0 flex-1 truncate text-right text-[13.5px] text-muted">{value}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-muted transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
          >
            {/* the sections bring their own top margins and labels; trim them inside a row */}
            <div className="px-4 pb-4 [&>*:first-child]:mt-0">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Your name: shown in the Studio greeting, the menu, and to your team's managers. */
function NameSection({ initial }: { initial: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = value.trim().replace(/\s+/g, " ").slice(0, 60);
    setErr(null);
    if (!next) return setErr("Enter your name.");
    setBusy(true);
    try {
      const { error } = await withTimeout<UserResponse>((await supabaseBrowser()).auth.updateUser({ data: { display_name: next } }));
      if (error) setErr(error.message);
      else {
        setSaved(next);
        setValue(next);
        toast("Name saved");
        router.refresh();
      }
    } catch {
      setErr(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };
  const changed = value.trim() !== saved;
  return (
    <form onSubmit={submit} className="mt-7" data-testid="account-name">
      <label htmlFor="account-name-input" className={fieldLabel}>
        Name
      </label>
      <div className="mt-2.5 flex gap-2">
        <input
          id="account-name-input"
          value={value}
          onChange={(e) => (setValue(e.target.value), setErr(null))}
          maxLength={60}
          autoComplete="name"
          placeholder="Your name"
          className="field min-w-0 flex-1 rounded-[16px] border border-line bg-surface px-4 py-3.5 text-[16px] text-ink"
        />
        <button type="submit" disabled={busy || !changed} className="shrink-0 rounded-full bg-thread px-5 text-[15px] font-semibold text-paper transition-opacity disabled:opacity-40">
          {busy ? "Saving..." : "Save"}
        </button>
      </div>
      {err ? <p className="mt-2 text-[13px] text-coral">{err}</p> : <p className={helper}>Shown in your Studio greeting and to your team&apos;s managers.</p>}
    </form>
  );
}

function EmailSection({ email }: { email: string }) {
  const [value, setValue] = useState(email);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = value.trim();
    setErr(null);
    setSentTo(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) return setErr("Enter a valid email address.");
    if (next.toLowerCase() === email.toLowerCase()) return setErr("That's already your email.");
    setBusy(true);
    try {
      // Moving an account onto a temporary inbox is refused like signing up with one (the database refuses it too).
      const { refusal, reached } = await checkEmail(next);
      if (refusal || !reached) {
        setBusy(false);
        return setErr(refusal ?? "We couldn't check that email right now. Try again in a moment.");
      }
      const { error } = await withTimeout<UserResponse>((await supabaseBrowser()).auth.updateUser({ email: next }, { emailRedirectTo: callback("/") }));
      if (error) setErr(refusedByDatabase(error.message) ?? error.message);
      else setSentTo(next);
    } catch {
      setErr(UNREACHABLE);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mt-7" noValidate>
      <label className="block">
        <span className={fieldLabel}>Email</span>
        <input
          type="email"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setErr(null);
          }}
          autoComplete="email"
          aria-invalid={err ? true : undefined}
          className={`field mt-1.5 !border-line !bg-surface text-ink w-full px-3.5 py-3 text-[15px] ${err ? "!border-coral" : ""}`}
        />
      </label>
      {err && <p className="mt-2 text-[13px] text-coral">{err}</p>}
      <p className={helper}>
        Signed in as <b className="font-semibold text-ink">{email}</b>. Changing this sends a confirmation link to <em>both</em> addresses, the old one and the
        new one, and the address only switches once you have opened both. Links expire in an hour.
      </p>
      {sentTo && (
        <p className="mt-3 rounded-[12px] bg-thread/[0.08] px-3.5 py-2.5 text-[13px] leading-relaxed text-thread" role="status">
          Check both inboxes: we sent a link to {email} and to {sentTo}. Open both and your email switches to {sentTo}.
        </p>
      )}
      <button type="submit" disabled={busy} className="rounded-full bg-surface font-semibold text-ink transition-colors hover:bg-white/[0.06] disabled:opacity-60 mt-4 w-full py-3.5 text-[15px]">
        {busy ? "Sending links" : "Change email"}
      </button>
    </form>
  );
}

function PasswordSection({ email }: { email: string }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [currentErr, setCurrentErr] = useState<string | null>(null);
  const [nextErr, setNextErr] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetErr, setResetErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const cErr = current ? null : "Enter your current password.";
    const nErr = passwordProblem(next) ?? (next && next === current ? "Pick a password you haven't used here." : null);
    setCurrentErr(cErr);
    setNextErr(nErr);
    if (cErr || nErr) return;
    setBusy(true);
    try {
      const supabase = await supabaseBrowser();
      // Prove the current password first: a fresh sign-in also satisfies Supabase's secure password change.
      const { error: signInErr } = await withTimeout<AuthTokenResponsePassword>(supabase.auth.signInWithPassword({ email, password: current }));
      if (signInErr) {
        setBusy(false);
        if (signInErr.code === "invalid_credentials" || /invalid login credentials/i.test(signInErr.message)) return setCurrentErr("That isn't your current password.");
        return setErr(signInErr.message);
      }
      // current_password too: Supabase checks it itself once "require current password" is on in its Auth settings.
      const { error } = await withTimeout<UserResponse>(supabase.auth.updateUser({ password: next, current_password: current }));
      setBusy(false);
      if (error) {
        if (error.code === "same_password") return setNextErr("Pick a password you haven't used here.");
        if (error.code === "weak_password") return setNextErr(error.message);
        return setErr(error.message);
      }
      setCurrent("");
      setNext("");
      toast("Password changed");
    } catch {
      setBusy(false);
      setErr(UNREACHABLE);
    }
  };

  const sendReset = async () => {
    setResetErr(null);
    setResetBusy(true);
    try {
      const { error } = await withTimeout<{ error: AuthError | null }>((await supabaseBrowser()).auth.resetPasswordForEmail(email, { redirectTo: callback("/reset") }));
      if (error) setResetErr(error.message);
      else setResetSent(true);
    } catch {
      setResetErr(UNREACHABLE);
    }
    setResetBusy(false);
  };

  return (
    <div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <input type="email" value={email} autoComplete="username" readOnly hidden />
        <div>
          <PasswordInput
            label="Current password"
            value={current}
            onChange={(v) => {
              setCurrent(v);
              setCurrentErr(null);
            }}
            autoComplete="current-password"
            invalid={Boolean(currentErr)}
          />
          {currentErr && <p className="mt-2 text-[13px] text-coral">{currentErr}</p>}
        </div>
        <div>
          <PasswordInput
            label="New password"
            value={next}
            onChange={(v) => {
              setNext(v);
              setNextErr(null);
            }}
            autoComplete="new-password"
            invalid={Boolean(nextErr)}
          />
          {nextErr && <p className="mt-2 text-[13px] text-coral">{nextErr}</p>}
          <p className={helper}>{PASSWORD_HINT}</p>
        </div>
        {err && <p className="text-[13px] text-coral">{err}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full py-3.5 text-[15px]">
          {busy ? "Changing password" : "Change password"}
        </button>
      </form>
      <button type="button" onClick={sendReset} disabled={resetBusy || resetSent} className="rounded-full bg-surface font-semibold text-ink transition-colors hover:bg-white/[0.06] disabled:opacity-60 mt-3 w-full py-3.5 text-[15px]">
        {resetBusy ? "Sending link" : resetSent ? "Link sent" : "I don't have my current password"}
      </button>
      {resetErr && <p className="mt-2 text-[13px] text-coral">{resetErr}</p>}
      <p className={helper} role={resetSent ? "status" : undefined}>
        {resetSent ? (
          <span className="text-thread">
            Sent to {email}. Open the link within an hour to set a new password.
          </span>
        ) : (
          <>
            Sends a one-time link to <b className="font-semibold text-ink">{email}</b>. Open it and you can set a new password without the old one. Useful if
            you sign in with Google and never typed a password here.
          </>
        )}
      </p>
    </div>
  );
}

function SubscriptionLink({ info }: { info: AccountInfo }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!info.hasBilling) {
    return info.tier === "free" ? (
      <div className="mt-6 text-center">
        <Link href="/pricing" onClick={closeAccount} className="text-[14px] text-thread hover:underline underline-offset-4">
          Upgrade
        </Link>
      </div>
    ) : null;
  }
  return (
    <div className="mt-6 text-center">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          const res = await fetch("/api/billing/portal", { method: "POST" }).catch(() => null);
          const b = res ? await res.json().catch(() => ({})) : {};
          if (res?.ok && b.url) return void (window.location.href = b.url);
          setErr(b.error ?? UNREACHABLE);
          setBusy(false);
        }}
        className="text-[14px] text-thread hover:underline underline-offset-4 disabled:opacity-60"
      >
        {busy ? "Opening billing" : "Manage or cancel subscription"}
      </button>
      {err && <p className="mt-2 text-[13px] text-coral">{err}</p>}
    </div>
  );
}

/** Opened from the menu's "Delete account": bring that section into view once the account has loaded. */
function ScrollToFocus() {
  useEffect(() => {
    if (accountFocus() !== "delete") return;
    const t = window.setTimeout(() => document.getElementById("danger-zone")?.scrollIntoView({ behavior: "smooth", block: "center" }), 250);
    return () => window.clearTimeout(t);
  }, []);
  return null;
}

function DangerZone() {
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Refused because a trial or plan can still charge: cancel in Stripe first.
  const [mustCancel, setMustCancel] = useState(false);
  const [opening, setOpening] = useState(false);
  const armed = typed.trim().toUpperCase() === "DELETE";

  const openBilling = async () => {
    setOpening(true);
    setErr(null);
    const res = await fetch("/api/billing/portal", { method: "POST" }).catch(() => null);
    const b = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok && b.url) return void (window.location.href = b.url);
    setErr(b.error ?? UNREACHABLE);
    setOpening(false);
  };

  const remove = async () => {
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: typed.trim().toUpperCase() }) }).catch(() => null);
    if (res?.ok) {
      // Notifications, parked files and upload tokens, and typed drafts kept in this tab go with the account.
      await signOutHere();
      // A full load, not a client push: every cached bit of the deleted account goes with it.
      window.location.replace("/");
      return;
    }
    const b = res ? await res.json().catch(() => ({})) : {};
    setMustCancel(b.code === "subscription_active");
    setErr(b.error ?? "Couldn't delete your account.");
    setBusy(false);
  };

  return (
    <div id="danger-zone">
      <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-coral">Danger zone</div>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">Permanently delete your account, documents, reels and credits. This cannot be undone.</p>
      {!confirming ? (
        <button type="button" onClick={() => setConfirming(true)} className="mt-4 w-full rounded-full border border-coral py-3.5 text-[15px] font-medium text-coral transition-colors hover:bg-coral hover:text-[#08110e]">
          Delete account
        </button>
      ) : (
        <div className="mt-4 rounded-[18px] bg-coral/[0.06] p-4">
          <label className="block">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-coral">Type DELETE to confirm</span>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="field mt-1.5 !border-line !bg-surface text-ink w-full px-3.5 py-3 font-mono text-[15px] focus:!border-coral"
            />
          </label>
          <p className="mt-2.5 text-[13px] leading-relaxed text-muted">Have a subscription or trial? Cancel it in Stripe first: deleting your account doesn&apos;t cancel it. Every document, reel and audio file is removed.</p>
          {err && (
            <p className="mt-2 text-[13px] text-coral" data-testid="delete-error">
              {err}
            </p>
          )}
          {mustCancel && (
            <button type="button" onClick={openBilling} disabled={opening} className="mt-3 w-full rounded-full bg-thread py-3 text-[14.5px] font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-60" data-testid="delete-cancel-stripe">
              {opening ? "Opening Stripe" : "Cancel in Stripe"}
            </button>
          )}
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => {
                setConfirming(false);
                setTyped("");
                setErr(null);
              }}
              className="rounded-full bg-surface font-semibold text-ink transition-colors hover:bg-white/[0.06] disabled:opacity-60 flex-1 py-3 text-[14.5px]"
            >
              Keep account
            </button>
            <button
              type="button"
              disabled={!armed || busy}
              onClick={remove}
              className="flex-1 rounded-full bg-coral py-3 text-[14.5px] font-semibold text-paper transition-opacity disabled:opacity-40"
            >
              {busy ? "Deleting" : "Delete forever"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
