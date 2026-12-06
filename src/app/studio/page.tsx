import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CheckoutReturn } from "@/components/shell/account-actions";
import { AppShell } from "@/components/shell/app-shell";
import { Studio, type StudioDoc } from "@/components/studio/studio";
import type { DailyRefreshQ } from "@/components/studio/daily-refresh";
import { extensionOf, supabaseConfigured } from "@/lib/config";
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
  const { data: reels } = await adminClient()
    .from("reels")
    .select("document_id,index,title,status,hook,headline:script_json->>headline,quiz:script_json->quiz")
    .in(
      "document_id",
      docs.map((d) => d.id),
    );
  const out = docs.map((d) => {
    const mine = (reels ?? []).filter((r) => r.document_id === d.id);
    const first = mine.find((r) => r.index === 1);
    const { playable, nextFreeAt } = freeReelLimit(d, viewer, { reelRows: mine.length });
    const unlocked = isUnlocked(d, viewer);
    if (nextFreeAt && Date.parse(nextFreeAt) > Date.now() && (!dripAt || nextFreeAt < dripAt)) dripAt = nextFreeAt;
    return {
      id: d.id,
      name: d.title ?? d.file_name,
      fileName: d.file_name,
      fileType: extensionOf(d.file_name),
      rawType: d.file_type ?? "",
      status: d.status,
      error: d.status === "failed" ? d.error : null,
      unlocked,
      freeReels: playable,
      createdAt: d.created_at,
      total: d.reel_count || mine.length || null,
      readyCount: mine.filter((r) => r.status === "ready").length,
      headline: (first?.headline as string | null) ?? null,
      hook: first?.hook ?? null,
      reels: mine
        .sort((a, b) => a.index - b.index)
        .map((r) => ({ index: r.index, title: r.title, status: r.status, headline: (r.headline as string | null) ?? r.hook ?? null, locked: !d.unlocked && r.index > playable })),
    };
  });
  // The daily refresh: one quiz question from a reel they can already watch, the same all day (Eastern), favouring
  // documents from earlier days (a refresher, not a repeat of what they just watched).
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  type Cand = DailyRefreshQ & { old: boolean };
  const cands: Cand[] = [];
  for (const d of out) {
    for (const r of (reels ?? []).filter((x) => x.document_id === d.id)) {
      const q = r.quiz as { question?: unknown; options?: unknown; answer?: unknown } | null;
      const options = Array.isArray(q?.options) ? (q!.options as unknown[]).filter((o): o is string => typeof o === "string" && o.trim() !== "").slice(0, 4) : [];
      const answer = typeof q?.answer === "number" ? q.answer : -1;
      const watchable = r.status === "ready" && (d.unlocked || r.index <= d.freeReels);
      if (!watchable || typeof q?.question !== "string" || options.length < 2 || answer < 0 || answer >= options.length) continue;
      cands.push({ day, docId: d.id, docName: d.name, reel: r.index, question: q.question, options, answer, old: Date.now() - Date.parse(d.createdAt) > 18 * 3600e3 });
    }
  }
  const pool = cands.some((c) => c.old) ? cands.filter((c) => c.old) : cands;
  const hash = (t: string) => [...t].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);
  const pick = pool.sort((a, b) => hash(`${viewer.userId}${day}${a.docId}${a.reel}`) - hash(`${viewer.userId}${day}${b.docId}${b.reel}`))[0];
  const refresh: DailyRefreshQ | null = pick ? { day: pick.day, docId: pick.docId, docName: pick.docName, reel: pick.reel, question: pick.question, options: pick.options, answer: pick.answer } : null;
  return { docs: out, dripAt, refresh };
}

/** Made in the last day. */
function isNewAccount(createdAt: string | undefined) {
  return Boolean(createdAt) && Date.now() - Date.parse(createdAt!) < 24 * 3600e3;
}
