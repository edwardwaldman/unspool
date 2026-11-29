"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

/** "Have a team code?": type the 6-digit code from your manager to join (signs you in first if needed). */
export function TeamCode() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const join = async () => {
    if (code.length !== 6) return setErr("Codes are 6 digits.");
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/teams/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    if (res?.status === 401) return router.push(`/login?next=${encodeURIComponent(`/teams/join/${code}`)}`);
    if (res?.ok && body.id) return router.push(`/teams/app?team=${body.id}`);
    setErr(body.error ?? "Couldn't join. Check the code and try again.");
    setBusy(false);
  };

  if (!open)
    return (
      <button
        type="button"
        onClick={() => (setOpen(true), window.setTimeout(() => input.current?.focus(), 30))}
        className="font-semibold text-thread underline underline-offset-4 hover:opacity-80"
        data-testid="open-team"
      >
        Have a team code?
      </button>
    );
  return (
    <form className="flex w-full max-w-[320px] flex-col items-center gap-2" onSubmit={(e) => (e.preventDefault(), void join())} data-testid="team-code">
      <div className="flex w-full gap-2">
        <input
          ref={input}
          value={code}
          onChange={(e) => (setCode(e.target.value.replace(/\D/g, "").slice(0, 6)), setErr(null))}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          placeholder="6-digit code"
          aria-label="Team code"
          className="field min-w-0 flex-1 rounded-full border border-line bg-surface px-5 py-3 text-center font-mono text-[20px] tracking-[0.3em] text-ink placeholder:font-sans placeholder:text-[15px] placeholder:tracking-normal placeholder:text-muted"
        />
        <button type="submit" disabled={busy || code.length !== 6} className="shrink-0 rounded-full bg-thread px-5 text-[15px] font-semibold text-paper disabled:opacity-50" data-testid="team-code-join">
          {busy ? "Joining..." : "Join"}
        </button>
      </div>
      {err && <p className="text-center text-[13px] text-coral" role="alert">{err}</p>}
    </form>
  );
}
