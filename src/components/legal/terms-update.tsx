"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TERMS_CHANGES, TERMS_EFFECTIVE, TERMS_PROMPT_LIVE, TERMS_VERSION } from "@/lib/legal";
import { useSessionUser } from "../auth/use-session";
import { signOutHere } from "../auth/leave-device";

/**
 * "We've updated our Terms": shown once to every signed-in account that agreed to an older version, until they agree
 * (a clear, recorded click is what makes new terms binding on existing users). Signing out is the only other way on.
 */
export function TermsUpdate() {
  const user = useSessionUser();
  const [needed, setNeeded] = useState(false);
  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!user || !TERMS_PROMPT_LIVE) return;
    let live = true;
    fetch("/api/terms", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { needsAccept?: boolean } | null) => live && setNeeded(Boolean(b?.needsAccept)))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [user]);
  if (!user || !needed) return null;

  const agree = async () => {
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/terms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: TERMS_VERSION, agree: true }) }).catch(() => null);
    setBusy(false);
    if (res?.ok) setNeeded(false);
    else setErr("Couldn't save that. Check your connection and try again.");
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-paper/95 px-4 pb-[max(16px,env(safe-area-inset-bottom))] sm:items-center" role="dialog" aria-modal="true" aria-labelledby="terms-update-title" data-testid="terms-update">
      <div className="w-full max-w-[420px] rounded-[24px] border border-line bg-surface p-6">
        <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">Effective {TERMS_EFFECTIVE}</div>
        <h2 id="terms-update-title" className="mt-1.5 font-display text-[24px] leading-tight text-ink">We&apos;ve updated our Terms and Privacy Policy</h2>
        <p className="mt-2 text-[14px] text-muted">Please read them and agree to keep using Unspool. The main changes:</p>
        <ul className="mt-3 space-y-2 text-[13.5px] leading-snug text-ink/90">
          {TERMS_CHANGES.map((c) => (
            <li key={c} className="flex gap-2">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-thread" aria-hidden />
              <span>{c}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-4 text-[13.5px] font-semibold">
          <Link href="/terms" target="_blank" className="text-thread underline underline-offset-4">Read the Terms</Link>
          <Link href="/privacy" target="_blank" className="text-thread underline underline-offset-4">Read the Privacy Policy</Link>
        </div>
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-[13.5px] text-ink">
          <input type="checkbox" checked={ticked} onChange={(e) => setTicked(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--thread)]" data-testid="terms-update-check" />
          <span>I have read and agree to the updated Terms of Service, including the arbitration agreement and class action waiver, and the Privacy Policy.</span>
        </label>
        {err && <p className="mt-2 text-[13px] text-coral" role="alert">{err}</p>}
        <button type="button" disabled={!ticked || busy} onClick={agree} className="btn-primary mt-4 w-full py-3 text-[15px] disabled:opacity-50" data-testid="terms-update-agree">
          {busy ? "Saving" : "Agree and continue"}
        </button>
        <button type="button" onClick={async () => (await signOutHere(), window.location.replace("/"))} className="mt-2.5 w-full py-2 text-[13px] text-muted hover:text-ink">
          Don&apos;t agree, sign me out
        </button>
      </div>
    </div>
  );
}
