"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { SpoolDTO, ViewerDTO } from "@/lib/spool-types";
import { Feed, type FeedItem } from "../reel/feed";

/** A team's training spool, read-only, in the normal reel player (views and quiz answers count as progress). */
export function TeamWatch({ teamId, docId }: { teamId: string; docId: string }) {
  const [data, setData] = useState<{ spool: SpoolDTO; viewer: ViewerDTO } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void fetch(`/api/teams/${teamId}/watch/${docId}`)
      .then(async (r) => {
        const b = await r.json().catch(() => ({}));
        if (!live) return;
        if (r.ok) setData(b);
        else setErr(b.error ?? "Couldn't open this training.");
      })
      .catch(() => live && setErr("Couldn't reach the server."));
    return () => {
      live = false;
    };
  }, [teamId, docId]);
  const items: FeedItem[] = useMemo(() => (data ? data.spool.reels.filter((r) => !r.locked).map((r) => ({ key: r.id, spool: data.spool, reel: r })) : []), [data]);
  if (err)
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-paper px-6 text-center">
        <p className="text-[15px] text-muted">{err}</p>
        <Link href={`/teams/app?team=${teamId}`} className="mt-4 rounded-full bg-thread px-5 py-2.5 text-[15px] font-semibold text-paper">Back to your team</Link>
      </div>
    );
  if (!data) return <div className="flex h-full w-full items-center justify-center bg-paper text-[15px] text-muted">Loading the training</div>;
  if (!items.length)
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-paper px-6 text-center">
        <p className="text-[15px] text-muted">No reels are ready in this training yet.</p>
        <Link href={`/teams/app?team=${teamId}`} className="mt-4 rounded-full bg-thread px-5 py-2.5 text-[15px] font-semibold text-paper">Back to your team</Link>
      </div>
    );
  return (
    <div className="h-full w-full">
      <Feed items={items} viewer={data.viewer} tab="doc" docHref={`/teams/app?team=${teamId}`} />
    </div>
  );
}
