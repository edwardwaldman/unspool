"use client";

import { useEffect, useRef } from "react";

/** How far through a reel it has to play to count as watched (Teams progress, "X of Y reels watched"). */
export const WATCHED_SHARE = 0.8;

/** Should this reel be saved as watched now? It played here, and it ended or got most of the way through. */
export function watchedNow(p: { played: boolean; progress: number; ended: boolean }) {
  return p.played && (p.ended || p.progress >= WATCHED_SHARE);
}

/**
 * Teams progress: a reel counts as watched once it has really played (most of the way through, or to its end), not the
 * moment it is on screen. Swiping through a 10-reel training in ten seconds without playing anything used to show
 * "10 of 10 reels watched" to the manager, and opening a training counted reel 1 before it played. A quiz answer is
 * saved on its own (and counts as watched too). Once per reel while it's on screen; the server keeps one row per
 * person per reel and checks who may watch it.
 */
export function useWatchedProgress(opts: { reelId: string; spoolId: string; off: boolean; playing: boolean; progress: number; ended: boolean }) {
  const { reelId, spoolId, off, playing, progress, ended } = opts;
  const played = useRef<string | null>(null);
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (playing && !off) played.current = reelId;
  }, [playing, off, reelId]);
  useEffect(() => {
    if (off || sent.current === reelId || !watchedNow({ played: played.current === reelId, progress, ended })) return;
    // Real reels only: not the demo, a public share page or a lab reel.
    if (!/^[0-9a-f-]{36}$/i.test(reelId) || spoolId === "demo" || spoolId.startsWith("share-")) return;
    sent.current = reelId;
    void fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reelId }), keepalive: true }).catch(() => undefined);
  }, [off, reelId, spoolId, progress, ended, playing]);
}
