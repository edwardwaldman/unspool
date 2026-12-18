"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Feed, type FeedItem } from "../reel/feed";
import { useSpool } from "../spool/use-spool";

/**
 * A team's training spool, read-only, in the normal reel player (reels watched and quiz answers count as progress).
 *
 * It loads like the owner's player (useSpool): polling while reels are still being made, re-fetching every 40 minutes
 * and on coming back to the tab, and on "unspool:reload". It used to fetch once, so the voice and video links (signed
 * for an hour) ran out mid-session and the reels went silent, and reels still being made stayed on their loading card.
 * `reel`: open at this reel ("Keep watching").
 */
export function TeamWatch({ teamId, docId, reel }: { teamId: string; docId: string; reel?: number }) {
  const { spool, viewer, error } = useSpool(docId, { url: `/api/teams/${teamId}/watch/${docId}` });
  const items: FeedItem[] = useMemo(() => (spool ? spool.reels.filter((r) => !r.locked).map((r) => ({ key: r.id, spool, reel: r })) : []), [spool]);
  // The asked-for reel, or the next one there is (a reel taken out since lands on the one after it).
  const initialIndex = useMemo(() => {
    if (!reel || !items.length) return 0;
    const i = items.findIndex((it) => (it.reel?.index ?? 0) >= reel);
    return i < 0 ? items.length - 1 : i;
  }, [reel, items]);
  if (error && !spool)
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-paper px-6 text-center">
        <p className="text-[15px] text-muted">{error.status === 404 ? "Couldn't open this training." : error.message}</p>
        <Link href={`/teams/app?team=${teamId}`} className="mt-4 rounded-full bg-thread px-5 py-2.5 text-[15px] font-semibold text-paper">Back to your team</Link>
      </div>
    );
  if (!spool) return <div className="flex h-full w-full items-center justify-center bg-paper text-[15px] text-muted">Loading the training</div>;
  if (!items.length)
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-paper px-6 text-center">
        <p className="text-[15px] text-muted">No reels are ready in this training yet.</p>
        <Link href={`/teams/app?team=${teamId}`} className="mt-4 rounded-full bg-thread px-5 py-2.5 text-[15px] font-semibold text-paper">Back to your team</Link>
      </div>
    );
  return (
    <div className="h-full w-full">
      {/* A member's copy comes marked readOnly (the server knows whose document it is): no delete, edit, share link or retry. */}
      <Feed items={items} viewer={viewer} tab="doc" docHref={`/teams/app?team=${teamId}`} initialIndex={initialIndex} />
    </div>
  );
}
