"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Phase = { k: "loading" } | { k: "ask"; name: string } | { k: "joining"; name: string } | { k: "error"; msg: string };

async function post(code: string, preview: boolean) {
  const res = await fetch("/api/teams/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, preview }) }).catch(() => null);
  const body = res ? ((await res.json().catch(() => ({}))) as { id?: string; name?: string; error?: string }) : { error: "Couldn't reach the server." };
  return { ok: Boolean(res?.ok), body };
}

/**
 * An invite link: names the team and asks first. It used to join on page load, so any site could send a signed-in
 * visitor through /teams/join/<code> and enrol them (sharing their name and email with that team's managers).
 */
export function JoinTeam({ code }: { code: string }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ k: "loading" });
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    void post(code, true).then(({ ok, body }) => setPhase(ok && body.name ? { k: "ask", name: body.name } : { k: "error", msg: body.error ?? "Couldn't find that team." }));
  }, [code]);
  const join = async (name: string) => {
    setPhase({ k: "joining", name });
    const { ok, body } = await post(code, false);
    if (ok && body.id) router.replace(`/teams/app?team=${body.id}`);
    else setPhase({ k: "error", msg: body.error ?? "Couldn't join the team." });
  };
  return (
    <div className="flex min-h-full w-full flex-col items-center justify-center bg-paper px-6 text-center">
      {phase.k === "error" ? (
        <>
          <div className="font-display text-[24px] text-ink">That didn&apos;t work</div>
          <p className="mt-2 max-w-[320px] text-[14px] text-muted">{phase.msg}</p>
          <Link href="/teams/app" className="mt-5 rounded-full bg-thread px-5 py-2.5 text-[15px] font-semibold text-paper">Go to Teams</Link>
        </>
      ) : phase.k === "loading" ? (
        <p className="text-[15px] text-muted">Finding your team</p>
      ) : (
        <>
          <div className="text-[13px] text-muted">You&apos;re invited to join</div>
          <div className="mt-1 max-w-[340px] break-words font-display text-[26px] leading-tight text-ink" data-testid="join-team-name">{phase.name}</div>
          {/* What a manager's view of the team (api/teams/[id]) gets about each member: the name, a masked email and, per
              training set, the reels watched and the quizzes answered and got right. */}
          <p className="mt-3 max-w-[330px] text-[13.5px] text-muted">The team&apos;s managers will see your name, a shortened email and, for each training set, how many reels you&apos;ve watched and how many quizzes you answered and got right. You can leave any time.</p>
          <div className="mt-5 flex gap-2">
            <Link href="/teams/app" className="rounded-full border border-line px-5 py-2.5 text-[15px] font-semibold text-ink">Not now</Link>
            <button type="button" onClick={() => void join(phase.name)} disabled={phase.k === "joining"} className="rounded-full bg-thread px-5 py-2.5 text-[15px] font-semibold text-paper disabled:opacity-60" data-testid="join-team">
              {phase.k === "joining" ? "Joining..." : "Join team"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
