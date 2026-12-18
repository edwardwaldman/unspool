"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReelDTO, SpoolDTO, ViewerDTO } from "@/lib/spool-types";

function settled(s: SpoolDTO) {
  if (s.status === "failed") return true;
  // Still being processed: right after planning every reel is briefly locked until the free reel (or credits)
  // are granted a few seconds later, so "everything locked" mustn't stop polling yet.
  if (s.status !== "ready" || !s.reels.length) return false;
  // A reel made just in time (`later`) isn't being made yet: nothing to poll for until the viewer gets near it, when
  // the player asks for it and reloads (useMakeAhead).
  // A reel playing while its voice streams in (`streaming`) is still being made: keep polling for its next lines.
  return s.reels.every((r) => r.locked || r.later || (r.status === "ready" && !r.streaming) || r.status === "failed");
}

/**
 * Still waiting for reel 1 to become playable: the document is being read, planned or written and reel 1 isn't ready
 * (or streaming) yet. Not a queued document (it can wait hours) or a failed one.
 */
function waitingForFirst(s: SpoolDTO) {
  if (!["uploading", "uploaded", "extracting", "planning", "scripting"].includes(s.status)) return false;
  const first = s.reels.find((r) => r.index === 1);
  // A locked reel 1 counts as waiting too: right after planning every reel is briefly locked until it's paid for.
  return !first || (first.status !== "ready" && first.status !== "failed");
}
/**
 * While reel 1 is being waited on, the spool is fetched this often instead of every 1.2 s: it used to turn playable on
 * the server up to ~1.6 s (one wait plus one fetch) before the loading screen noticed. Only for the first two minutes
 * on this page, so a document that runs long goes back to the usual pace.
 */
const FIRST_REEL_POLL_MS = 500;
const FIRST_REEL_FAST_FOR_MS = 120_000;

/** A reel minus its signed URLs (re-signed on every fetch), so an unchanged reel compares equal across polls. */
const unsigned = (u: string | undefined) => u?.split("?")[0];
function signature(r: ReelDTO) {
  const audio = r.audio ? Object.fromEntries(Object.entries(r.audio).map(([k, a]) => [k, { ...a, url: unsigned((a as { url?: string }).url) }])) : undefined;
  return JSON.stringify({ ...r, audio, videoUrl: unsigned(r.videoUrl) });
}

/**
 * Keep every reel that hasn't changed as the exact object already on screen. Polling re-signs the audio and
 * video URLs each time; handing the player new URLs every 2 s restarted the reel being watched while the rest
 * of the document was still generating.
 */
/** When each reel object was first handed to the player. Its signed links expire after an hour (lib/spool.ts), so a
 * kept object is swapped for the fresh one after a while (the player keys on content, so swapping doesn't restart
 * anything). Shorter than the 40-minute re-fetch below: at 45 minutes that re-fetch kept the 40-minute-old objects, and
 * their links ran out at 60 minutes, 20 minutes before the next one. */
const born = new WeakMap<ReelDTO, number>();
export const RESIGN_MS = 30 * 60e3;
/** A settled spool is still fetched this often while open, for fresh media links. */
export const REFRESH_MS = 40 * 60e3;

export function keepStable(prev: SpoolDTO | null, next: SpoolDTO): SpoolDTO {
  next.reels.forEach((r) => born.set(r, Date.now()));
  if (!prev || prev.id !== next.id) return next;
  const old = new Map(prev.reels.map((r) => [r.id, r]));
  let same = prev.reels.length === next.reels.length;
  const reels = next.reels.map((r, i) => {
    const o = old.get(r.id);
    const fresh = o && Date.now() - (born.get(o) ?? 0) < RESIGN_MS;
    const keep = o && fresh && signature(o) === signature(r) ? o : r;
    if (keep !== prev.reels[i]) same = false;
    return keep;
  });
  const rest = (s: SpoolDTO) => JSON.stringify({ ...s, reels: null });
  return same && rest(prev) === rest(next) ? prev : { ...next, reels };
}

/**
 * Fetch a spool and keep polling while its reels are still being generated. `url`: where it comes from, when not the
 * owner's /api/documents/<id> (a team's training: /api/teams/<team>/watch/<id>).
 */
export function useSpool(id: string, opts: { keepPolling?: boolean; url?: string } = {}) {
  const url = opts.url ?? `/api/documents/${id}`;
  const [spool, setSpool] = useState<SpoolDTO | null>(null);
  const [viewer, setViewer] = useState<ViewerDTO | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [nonce, setNonce] = useState(0);
  const keep = useRef(opts.keepPolling);
  useEffect(() => {
    keep.current = opts.keepPolling;
  }, [opts.keepPolling]);

  useEffect(() => {
    let cancelled = false;
    let loadedOnce = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const mountedAt = Date.now();
    const schedule = (ms: number) => {
      if (!cancelled) timer = setTimeout(load, ms);
    };
    // Hidden tab or locked phone: don't poll every second for nobody (server load and cost); fetch the moment it's
    // back on screen instead.
    let waiting: (() => void) | null = null;
    const whenVisible = () => {
      if (waiting) return;
      waiting = () => {
        if (document.hidden) return;
        document.removeEventListener("visibilitychange", waiting!);
        waiting = null;
        if (!cancelled) void load();
      };
      document.addEventListener("visibilitychange", waiting);
    };
    async function load() {
      if (document.hidden && loadedOnce) return whenVisible();
      loadedOnce = true;
      try {
        const res = await fetch(url, { cache: "no-store" });
        const body = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setError({ status: res.status, message: body.error ?? "Couldn't load this spool." });
          if (res.status !== 404 && res.status !== 503) schedule(4000);
          return;
        }
        setError(null);
        setSpool((prev) => keepStable(prev, body.spool));
        setViewer(body.viewer);
        if (!settled(body.spool) || keep.current) schedule(settled(body.spool) ? 2000 : waitingForFirst(body.spool) && Date.now() - mountedAt < FIRST_REEL_FAST_FOR_MS ? FIRST_REEL_POLL_MS : 1200);
        // Free drip: refetch when the next free reel can be unlocked, so the countdown flips to "ready".
        else if (body.spool.nextFreeUnlockAt && Date.parse(body.spool.nextFreeUnlockAt) > Date.now()) schedule(Math.min(REFRESH_MS, Math.max(1000, Date.parse(body.spool.nextFreeUnlockAt) - Date.now() + 1500)));
        // Everything made: still re-fetch every 40 minutes while it's open, so media links (signed for an hour) are
        // renewed before they run out mid-session.
        else schedule(REFRESH_MS);
      } catch {
        schedule(4000);
      }
    }
    schedule(0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      if (waiting) document.removeEventListener("visibilitychange", waiting);
    };
  }, [id, url, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  // Back to a tab left open a long time (polling stopped once the reels were made): fetch again for fresh links.
  const loadedAt = useRef(0);
  useEffect(() => {
    if (spool) loadedAt.current = Date.now();
  }, [spool]);
  useEffect(() => {
    const onVis = () => {
      if (!document.hidden && loadedAt.current && Date.now() - loadedAt.current > RESIGN_MS) reload();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [reload]);
  // Unlocks (free drip, credits) ask every open spool to refetch.
  useEffect(() => {
    window.addEventListener("unspool:reload", reload);
    return () => window.removeEventListener("unspool:reload", reload);
  }, [reload]);
  return { spool, viewer, error, reload };
}

/**
 * All spools: every document (and reel) that hasn't changed stays the object already on screen, as on a document's own
 * page (keepStable). Each refetch re-signs every link, and new objects with new links started the rendered video being
 * watched over from the top on every refresh (every 20 s while a document was still being made).
 */
export function keepStableFeed<T extends { spools: SpoolDTO[] }>(prev: T | null, next: T): T {
  // Every load goes through keepStable, the first one too: it notes when each reel object was handed over.
  const old = new Map((prev?.spools ?? []).map((s) => [s.id, s]));
  return { ...next, spools: next.spools.map((s) => keepStable(old.get(s.id) ?? null, s)) };
}
