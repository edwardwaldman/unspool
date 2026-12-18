import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CheckoutReturn } from "@/components/shell/account-actions";
import { AppShell } from "@/components/shell/app-shell";
import { Studio, type StudioDoc } from "@/components/studio/studio";
import type { DailyRefreshQ } from "@/components/studio/daily-refresh";
import { supabaseConfigured } from "@/lib/config";
import { badgeType } from "@/lib/upload-rules";
import { REEL_LINE_COLUMNS, pickDailyRefresh, reelsByDocument, type ReelLine } from "@/lib/studio-reels";
import { parseReelStyle } from "@/lib/reel-style";
import { listDocuments } from "@/lib/spool";
import { canEditStyle } from "@/lib/studio";
import { freeReelLimit, isUnlocked } from "@/lib/access";
import { tierOf } from "@/lib/credits";
import { PLANS } from "@/lib/plans";
import { adminClient } from "@/lib/supabase/admin";
import { clientIpHash, getViewer, type Viewer } from "@/lib/viewer";
import { rememberOwnerNetwork } from "@/lib/settings";
import { nextFreeReelAt, queueState } from "@/lib/queue";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Studio", robots: { index: false } };

/** A signed-in account's home: upload, their documents and reel style. Signed out goes to the landing. */
export default async function StudioPage() {
  if (!supabaseConfigured) redirect("/");
  const viewer = await getViewer();
  if (!viewer.userId) redirect("/");
  // The owner's network: signed-out tests from it (a private window, another browser) skip the free limits.
  if (viewer.isOwner) await rememberOwnerNetwork(await clientIpHash()).catch(() => undefined);
  // A brand-new account (made in the last day, nothing uploaded yet) gets the welcome pop-up and Studio tour.
  const { data: auth } = await adminClient().auth.admin.getUserById(viewer.realUserId ?? viewer.userId).catch(() => ({ data: { user: null } }));
  const isNew = isNewAccount(auth.user?.created_at);
  // First name for the Studio greeting (Google gives a full name; email sign-ups may have none).
  // display_name is what they set in Manage account (Google sign-in can rewrite full_name each time).
  const meta = (auth.user?.user_metadata ?? {}) as { display_name?: string; full_name?: string; name?: string };
  const firstName = (meta.display_name ?? meta.full_name ?? meta.name ?? "").trim().split(/\s+/)[0] || null;
  // The queue, read only: nothing starts on its own. When a queued upload's turn comes it shows a Ready button.
  const free = tierOf(viewer.profile) === "free";
  const moved = await queueState(viewer).catch((err) => (console.error("studio: queue", err), { queued: 0, nextAt: null, ready: false }));
  const capAt = free ? (moved.nextAt ?? (await nextFreeReelAt(viewer).catch(() => null))) : null;
  const { docs, dripAt, refresh } = await studioDocs(viewer).catch((err) => (console.error("studio: could not load documents", err), { docs: [] as StudioDoc[], dripAt: null, refresh: null }));
  // The next free reel: the daily limit resetting, or else a document's next drip (whichever the account waits on).
  const nextAt = free ? (capAt ?? dripAt) : null;
  return (
    <AppShell active="reels" workbench>
      <Suspense>
        <CheckoutReturn />
      </Suspense>
      <Studio docs={docs} isNew={docs.length === 0 && isNew} fresh={isNew} email={viewer.email} plan={PLANS[tierOf(viewer.profile)].name} style={parseReelStyle(viewer.profile?.reel_style)} canEdit={canEditStyle(viewer)} name={firstName} refresh={refresh} queue={free || moved.queued ? { nextAt, queued: moved.queued, ready: moved.ready } : undefined} />
    </AppShell>
  );
}

async function studioDocs(viewer: Viewer): Promise<{ docs: StudioDoc[]; dripAt: string | null; refresh: DailyRefreshQ | null }> {
  const docs = await listDocuments(viewer, 100);
  if (!docs.length) return { docs: [], dripAt: null, refresh: null };
  let dripAt: string | null = null;
  const db = adminClient();
  // Every reel, a few documents at a time (one read of all of them was cut at the API's 1,000 rows: studio-reels.ts).
  const reels = await reelsByDocument(
    docs.map((d) => d.id),
    (part) => db.from("reels").select(REEL_LINE_COLUMNS).in("document_id", part).order("document_id").order("index").overrideTypes<ReelLine[], { merge: false }>(),
  );
  const out: StudioDoc[] = docs.map((d) => {
    const mine = reels.get(d.id) ?? [];
    const first = mine.find((r) => r.index === 1);
    const { playable, nextFreeAt } = freeReelLimit(d, viewer, { reelRows: mine.length });
    const unlocked = isUnlocked(d, viewer);
    if (nextFreeAt && Date.parse(nextFreeAt) > Date.now() && (!dripAt || nextFreeAt < dripAt)) dripAt = nextFreeAt;
    return {
      id: d.id,
      name: d.title ?? d.file_name,
      // A typed topic or a paste by what it is (TOPIC / TEXT): its file name is its title, not a file name.
      fileType: badgeType(d.file_type, d.file_name),
      status: d.status,
      error: d.status === "failed" ? d.error : null,
      unlocked,
      freeReels: playable,
      createdAt: d.created_at,
      total: d.reel_count || mine.length || null,
      readyCount: mine.filter((r) => r.status === "ready").length,
      headline: first?.headline ?? null,
      hook: first?.hook ?? null,
    };
  });
  // The daily refresh: one quiz question from a reel they can already watch (only the first few quizzes in the day's
  // order are read). A failed read leaves it out for now rather than the whole list.
  const refresh = await pickDailyRefresh(viewer.userId!, out, reels, (ids, indexes) =>
    db.from("reels").select("document_id,index,quiz:script_json->quiz").in("document_id", ids).in("index", indexes).eq("status", "ready").overrideTypes<{ document_id: string; index: number; quiz: unknown }[], { merge: false }>(),
  ).catch((err) => (console.error("studio: daily refresh", err), null));
  return { docs: out, dripAt, refresh };
}

/** Made in the last day. */
function isNewAccount(createdAt: string | undefined) {
  return Boolean(createdAt) && Date.now() - Date.parse(createdAt!) < 24 * 3600e3;
}
