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
/** When each reel object was first handed to the player. Its signed links expire an hour after signing (the server
 * may hand out one signed up to 10 minutes earlier), so a kept object is swapped for the fresh one after 30 minutes
 * (the player keys on content, so swapping doesn't restart anything). */
const born = new WeakMap<ReelDTO, number>();
export const RESIGN_MS = 30 * 60e3;
/**
 * The whole spool is fetched again at least this often, even while polls answer "unchanged" or nothing is being made,
 * so a kept reel is swapped within 30 + 15 minutes: its links (at most 10 minutes old when sent) never run out on screen.
 * (It used to be 40 minutes against a 45-minute swap, so a reel kept at the 40-minute fetch played links that had
 * expired at 60 until the fetch at 80.)
 */
export const REFRESH_MS = 15 * 60e3;
/** While polling, the viewer (usage meter, tier) is refreshed this often; an unlock or a purchase reloads at once. */
const VIEWER_MS = 20_000;
/** Failed fetches back off from 4 s to a minute (with jitter); after this many in a row with nothing on screen, an
 * error with Retry replaces the loading screen (it used to spin on "reading your document" for good). */
const BACKOFF_MS = 4000;
const BACKOFF_MAX_MS = 60_000;
const FAILS_BEFORE_ERROR = 3;
const OFFLINE = "Couldn't reach Unspool. Check your connection.";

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

/** The same viewer as the one on screen (a new object every refresh re-rendered the whole player for nothing). */
const sameViewer = (a: ViewerDTO | null, b: ViewerDTO | null) => a === b || (a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b));

/**
 * A failed load: `status` 0 for a network error or an answer that wasn't a spool. `stalled`: it has failed several
 * times in a row (it keeps retrying, backing off), so the page can say so instead of a loading screen that never ends.
 */
export type SpoolError = { status: number; message: string; failures: number; stalled: boolean };

/**
 * Fetch a spool and keep polling while its reels are still being generated. `url`: where it comes from, when not the
 * owner's /api/documents/<id> (a team's training: /api/teams/<team>/watch/<id>).
 */
export function useSpool(id: string, opts: { keepPolling?: boolean; url?: string } = {}) {
  const url = opts.url ?? `/api/documents/${id}`;
  const [spool, setSpool] = useState<SpoolDTO | null>(null);
  const [viewer, setViewer] = useState<ViewerDTO | null>(null);
  const [error, setError] = useState<SpoolError | null>(null);
  const [nonce, setNonce] = useState(0);
  const keep = useRef(opts.keepPolling);
  useEffect(() => {
    keep.current = opts.keepPolling;
  }, [opts.keepPolling]);
  // When the whole spool last arrived (for the tab-return refresh below).
  const fullAt = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let loadedOnce = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const mountedAt = Date.now();
    // The spool on screen and the version the server gave for it: sent back on each poll, it answers "unchanged" in a
    // few bytes until something changes, instead of the whole spool with every media link signed again.
    let last: SpoolDTO | null = null;
    let version: string | null = null;
    let loadedAt = 0;
    let viewerAt = 0;
    let failures = 0;
    const schedule = (ms: number) => {
      if (!cancelled) timer = setTimeout(load, ms);
    };
    const fail = (status: number, message: string, retry: boolean) => {
      failures++;
      setError({ status, message, failures, stalled: failures >= FAILS_BEFORE_ERROR });
      if (retry) schedule(Math.min(BACKOFF_MAX_MS, BACKOFF_MS * 2 ** (failures - 1)) * (0.8 + Math.random() * 0.4));
    };
    const next = (s: SpoolDTO) => {
      if (!settled(s) || keep.current) schedule(settled(s) ? 2000 : waitingForFirst(s) && Date.now() - mountedAt < FIRST_REEL_FAST_FOR_MS ? FIRST_REEL_POLL_MS : 1200);
      // Free drip: refetch when the next free reel can be unlocked, so the countdown flips to "ready".
      else if (s.nextFreeUnlockAt && Date.parse(s.nextFreeUnlockAt) > Date.now()) schedule(Math.min(REFRESH_MS, Math.max(1000, Date.parse(s.nextFreeUnlockAt) - Date.now() + 1500)));
      // Everything made: still re-fetch while it's open, so media links (signed for an hour) are renewed before they
      // run out mid-session.
      else schedule(REFRESH_MS);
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
      const now = Date.now();
      const poll = Boolean(last && version) && now - loadedAt < REFRESH_MS;
      const query = poll ? `?v=${encodeURIComponent(version!)}${now - viewerAt >= VIEWER_MS ? "&viewer=1" : ""}` : "";
      try {
        const res = await fetch(`${url}${query}`, { cache: "no-store" });
        const body = (await res.json().catch(() => null)) as
          | { spool?: SpoolDTO; viewer?: ViewerDTO | null; v?: string; unchanged?: boolean; error?: string }
          | null;
        if (cancelled) return;
        if (!res.ok) return fail(res.status, body?.error ?? "Couldn't load this spool.", res.status !== 404 && res.status !== 503);
        if (body?.unchanged && last) {
          failures = 0;
          setError(null);
          if (body.viewer !== undefined) {
            viewerAt = now;
            const v = body.viewer;
            setViewer((prev) => (sameViewer(prev, v) ? prev : v));
          }
          return next(last);
        }
        // A 200 that isn't a spool (a captive portal or a proxy's page): a failure, not a crash in keepStable.
        if (!body?.spool || !Array.isArray(body.spool.reels)) return fail(0, OFFLINE, true);
        const fresh = body.spool;
        failures = 0;
        last = fresh;
        version = body.v ?? null;
        loadedAt = viewerAt = fullAt.current = now;
        setError(null);
        setSpool((prev) => keepStable(prev, fresh));
        const v = body.viewer ?? null;
        setViewer((prev) => (sameViewer(prev, v) ? prev : v));
        next(fresh);
      } catch {
        if (!cancelled) fail(0, OFFLINE, true);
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
  // Back to a tab left open a long time (polling stopped once the reels were made, and a background tab's timers
  // run late): fetch again for fresh links.
  useEffect(() => {
    const onVis = () => {
      if (!document.hidden && fullAt.current && Date.now() - fullAt.current > REFRESH_MS) reload();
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
