"use client";

import { useEffect, useRef } from "react";
import type { ReelDTO, SpoolDTO } from "@/lib/spool-types";

const DOCUMENT_ID = /^[0-9a-f-]{36}$/i;
const RETRY_MS = 10_000;

/**
 * Just-in-time reels: a paid document's later reels are made as the viewer gets near them. While any reel of the spool
 * on screen is waiting (`later`), say which reel the viewer is on (after a short pause, so a fast swipe through several
 * reels sends one request, and only when it's further than any reel already said, so swiping back sends nothing), and
 * reload the open spools when that set more reels going.
 *
 * While the reel on screen isn't made yet in a settled document (polling has stopped there), ask again and reload every
 * 10 s whatever the answer: a lost response, a second tab or a reel already being made would otherwise leave the
 * spinner up until a refresh.
 */
export function useMakeAhead(spool: SpoolDTO | null, index: number | null, current?: ReelDTO | null) {
  const id = spool?.id ?? "";
  const waiting = Boolean(spool?.reels.some((r) => r.later));
  const stuck = Boolean(spool?.status === "ready" && current && !current.locked && current.status !== "ready" && current.status !== "failed");
  const sent = useRef<{ id: string; max: number }>({ id: "", max: 0 });
  useEffect(() => {
    if ((!waiting && !stuck) || !index || !DOCUMENT_ID.test(id)) return;
    if (sent.current.id !== id) sent.current = { id, max: 0 };
    const ask = (reload: boolean) =>
      fetch(`/api/documents/${id}/ahead`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ index }), keepalive: true })
        .then((res) => (res.ok ? res.json() : null))
        .then((body: { queued?: number } | null) => {
          if (body?.queued || reload) window.dispatchEvent(new Event("unspool:reload"));
        })
        .catch(() => undefined);
    const further = index > sent.current.max;
    const timer = further || stuck
      ? setTimeout(() => {
          sent.current.max = Math.max(sent.current.max, index);
          void ask(stuck);
        }, 400)
      : undefined;
    const retry = stuck ? setInterval(() => void ask(true), RETRY_MS) : undefined;
    return () => {
      clearTimeout(timer);
      clearInterval(retry);
    };
  }, [id, index, waiting, stuck]);
}
