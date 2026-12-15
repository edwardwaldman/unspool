"use client";

import { useEffect, useRef } from "react";
import type { ReelDTO, SpoolDTO, ViewerDTO } from "@/lib/spool-types";
import { track } from "../analytics/track";
import { markStudied } from "../studio/streak";

/**
 * The visit log's "loading_done" (the loading card turned into the reel) and "reel_viewed" (a reel on screen and
 * playable), plus the streak and Teams progress. Shared by the phone feed and the desktop workbench: the workbench used
 * to log neither, so desktop visits never showed a reel being watched (and the loading_5s test couldn't measure it).
 */
export function useReelViewTracking(active: { reel?: ReelDTO | null; spool?: SpoolDTO | null } | null | undefined, viewer: ViewerDTO | null | undefined) {
  // A reel still streaming in its voice counts once it's saved ready (only ready reels are recorded as watched).
  const viewedId = active?.reel && !active.reel.locked && active.reel.status === "ready" && !active.reel.streaming && active.reel.script ? active.reel.id : null;
  // The loading screen turning into the reel ("loading_left" fires then too): logged so the visit log can tell a reel
  // that arrived from someone who gave up waiting.
  const wasLoading = useRef<string | null>(null);
  const activeStatus = active?.reel && !active.reel.locked ? `${active.reel.id}:${active.reel.status === "ready" ? "ready" : "loading"}` : null;
  useEffect(() => {
    if (!activeStatus) return;
    const [id, state] = activeStatus.split(":");
    if (state === "loading") wasLoading.current = id;
    else if (wasLoading.current === id) {
      wasLoading.current = null;
      track("loading_done", active?.reel?.index);
    }
  }, [activeStatus]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!viewedId) return;
    track("reel_viewed", active?.reel?.index);
    markStudied();
    // Teams progress: signed-in people's watched reels (their own documents, or their team's training)
    const sid = active?.spool?.id ?? "";
    if (viewer?.signedIn && /^[0-9a-f-]{36}$/i.test(viewedId) && !sid.startsWith("share-")) void fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reelId: viewedId }), keepalive: true }).catch(() => undefined);
  }, [viewedId]); // eslint-disable-line react-hooks/exhaustive-deps
}
