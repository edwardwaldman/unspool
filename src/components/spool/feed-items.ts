import type { SpoolDTO } from "@/lib/spool-types";
import type { FeedItem } from "../reel/feed";

/**
 * One feed slot per reel, keyed by its document and place (reel 1, reel 2...). The loading slot before the plan exists
 * is reel 1's slot too: keyed differently, the loading screen (and the game someone was playing on it) was thrown away
 * and rebuilt the moment the plan arrived, and the reels after it appeared in the same instant, so a swipe landed on
 * locked reel 2. The document is in the key because the loading card's minimum hold and its step clock are kept per
 * slot key for the whole tab (loading-reel.tsx): keyed "reel-1" alone, the next document opened in the same tab took
 * over the first one's clock, and skipped its 8 s hold.
 */
export function itemsFor(spool: SpoolDTO | null, documentId: string): FeedItem[] {
  if (!spool || spool.reels.length === 0) return [{ key: `${documentId}:reel-1`, spool, reel: null }];
  return spool.reels.map((r) => ({ key: `${documentId}:reel-${r.index}`, spool, reel: r }));
}

/** What to tell someone whose Try again the server turned down (or never reached). */
export async function retryRefusal(res: Response | null): Promise<string> {
  if (!res) return "Couldn't reach Unspool. Check your connection and try again.";
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
  return typeof body?.error === "string" && body.error ? body.error : "Couldn't try again right now. Try again in a minute.";
}
