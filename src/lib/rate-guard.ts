import "server-only";
import { claimRate } from "./rate";
import { adminClient } from "./supabase/admin";
import type { Viewer } from "./viewer";

/**
 * Limits for the routes that set paid work going (the writer, research, the reader and the voice) after a document
 * already exists: [hits, window in seconds], per viewer (the account, else the signed-out browser) and, for the routes
 * that start new paid work, per network. New documents are limited where they're made (/api/uploads: bursts and daily
 * ledgers). These stop one viewer, or one network of throwaway accounts, from hammering the routes that start or restart
 * work on documents they already have. The numbers are far above what someone using the app reaches (a reel at a time, a
 * retry now and then).
 */
export const PAID_WORK_LIMITS = {
  /**
   * Reels just ahead of the one being watched: the player calls it as the viewer swipes, and every 10 s while the reel
   * on screen is still being made (use-make-ahead.ts). Per viewer only: it sends only reels already paid for, and a class
   * or an office watching on one network must not share one limit (signed-in work is limited per account, not per
   * network: a class on one wifi used to block itself).
   */
  ahead: { viewer: [120, 600] },
  /**
   * The browser's "the file is in storage, start it": once per upload, and only an upload's first start does any work.
   * Per viewer only: every upload passes here, and /api/uploads limits signed-in uploads per account, not per network.
   */
  start: { viewer: [30, 600] },
  /** Retry a failed reel or document (each document also has its own daily cap). */
  retry: { viewer: [30, 3600], network: [120, 3600] },
  /** The Ready button on a queued upload. */
  make: { viewer: [20, 3600], network: [60, 3600] },
  /** Rewrite one reel (accounts also have a daily cap per account). */
  edit: { network: [80, 86400] },
} as const satisfies Record<string, { viewer?: readonly [number, number]; network?: readonly [number, number] }>;

export type PaidWorkRoute = keyof typeof PAID_WORK_LIMITS;

/** Who a per-viewer limit counts: the account, else the signed-out browser, else nobody. */
export function viewerKey(viewer: Pick<Viewer, "userId" | "anonToken">): string | null {
  if (viewer.userId) return `u:${viewer.userId}`;
  if (viewer.anonToken) return `a:${viewer.anonToken.slice(0, 64)}`;
  return null;
}

export type PaidWorkVerdict = { ok: true } | { ok: false; status: 429 | 503; message: string };

/**
 * One hit against `route`'s limits for this viewer and network. The owner is never limited (these are abuse limits, not
 * the plans' own limits, which owner test views still get where the route applies them). `failOpen`: a rate check that couldn't be made lets the request through (for a route that only sends work
 * already paid for); otherwise it's refused, so a database hiccup never switches a cost limit off.
 */
export async function limitPaidWork(
  route: PaidWorkRoute,
  viewer: Pick<Viewer, "userId" | "anonToken" | "isOwner" | "ownerUnlimited">,
  ipHash: string | null,
  opts: { failOpen?: boolean } = {},
): Promise<PaidWorkVerdict> {
  if (viewer.isOwner || viewer.ownerUnlimited) return { ok: true };
  const limits: { viewer?: readonly [number, number]; network?: readonly [number, number] } = PAID_WORK_LIMITS[route];
  const who = viewerKey(viewer);
  const checks: Promise<boolean | null>[] = [];
  if (limits.viewer && who) checks.push(claimRate(`pw:${route}:${who}`, limits.viewer[0], limits.viewer[1]));
  if (limits.network && ipHash) checks.push(claimRate(`pw:${route}:n:${ipHash}`, limits.network[0], limits.network[1]));
  const results = await Promise.all(checks);
  if (results.some((r) => r === false)) return { ok: false, status: 429, message: "That's a lot of requests in a short time. Try again in a few minutes." };
  if (results.some((r) => r === null) && !opts.failOpen) return { ok: false, status: 503, message: "This is briefly unavailable. Try again in a minute." };
  return { ok: true };
}

/**
 * Documents still being read, researched or planned (before their reels are made): these runs are paid whatever the
 * credits, so an account may only have a few going at once. One that hasn't moved in 30 minutes is stuck, not running,
 * and doesn't count. "uploading" doesn't count either: nothing runs until the file arrives.
 */
export const SETTING_UP = ["uploaded", "extracting", "planning"] as const;
export const MAX_SETTING_UP = 4;

/** How many of this account's documents are being set up right now; null when that couldn't be read. */
export async function documentsSettingUp(userId: string): Promise<number | null> {
  const { count, error } = await adminClient()
    .from("documents")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .in("status", [...SETTING_UP])
    .gt("updated_at", new Date(Date.now() - 30 * 60e3).toISOString());
  if (error) {
    console.error("[rate-guard] counting documents being set up failed", error.message);
    return null;
  }
  return count ?? 0;
}

/**
 * A new document may start for this account: fewer than MAX_SETTING_UP of its documents are being set up. A count that
 * couldn't be read lets it start (the upload's own burst and daily limits still hold), so a slow database never stops
 * every upload.
 */
export async function maySetUpAnother(userId: string): Promise<boolean> {
  const n = await documentsSettingUp(userId);
  return n === null || n < MAX_SETTING_UP;
}
