"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Joins the team for an invite link straight away, then opens it. */
export function JoinTeam({ code }: { code: string }) {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    void (async () => {
      const res = await fetch("/api/teams/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) }).catch(() => null);
      const body = res ? ((await res.json().catch(() => ({}))) as { id?: string; error?: string }) : { error: "Couldn't reach the server." };
      if (res?.ok && body.id) router.replace(`/teams/app?team=${body.id}`);
      else setErr(body.error ?? "Couldn't join the team.");
    })();
  }, [code, router]);
  return (
    <div className="flex min-h-full w-full flex-col items-center justify-center bg-paper px-6 text-center">
      {err ? (
        <>
          <div className="font-display text-[24px] text-ink">That didn&apos;t work</div>
          <p className="mt-2 max-w-[320px] text-[14px] text-muted">{err}</p>
          <Link href="/teams/app" className="mt-5 rounded-full bg-thread px-5 py-2.5 text-[15px] font-semibold text-paper">Go to Teams</Link>
        </>
      ) : (
        <p className="text-[15px] text-muted">Joining your team</p>
      )}
    </div>
  );
}
