"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { MAX_REELS } from "@/lib/config";
import { SAMPLE_SPOOL } from "@/lib/sample";
import type { SpoolDTO, ViewerDTO } from "@/lib/spool-types";
import { Feed, type FeedItem } from "../reel/feed";
import { openAuth } from "../auth/auth-store";
import { toast } from "../ui/toast";
import { useLayout } from "../ui/use-media";
import { endLaunch, resumeUpload, retryUpload, useUpload, type UploadState } from "../upload/upload-store";
import { useSpool } from "./use-spool";
import { Workbench } from "./workbench";

/**
 * One feed slot per reel, keyed by its place (reel 1, reel 2...). The loading slot before the plan exists is reel 1's
 * slot too: keyed differently, the loading screen (and the game someone was playing on it) was thrown away and rebuilt
 * the moment the plan arrived, and the reels after it appeared in the same instant, so a swipe landed on locked reel 2.
 */
function itemsFor(spool: SpoolDTO | null): FeedItem[] {
  if (!spool || spool.reels.length === 0) return [{ key: "reel-1", spool, reel: null }];
  return spool.reels.map((r) => ({ key: `reel-${r.index}`, spool, reel: r }));
}

type ViewProps = {
  items: FeedItem[];
  viewer: ViewerDTO | null;
  docHref: string;
  initialIndex: number;
  upload?: UploadState | null;
  onIndexChange?: (i: number) => void;
  onRetry?: () => void;
  onDeleted?: () => void;
  onPlayGate?: () => void;
};

/** Phones and tablets get the vertical reel feed; desktops (>= 1024px) get the workbench around the same player. */
function SpoolView({ docHref, ...p }: ViewProps) {
  const layout = useLayout();
  if (layout === null) return <div className="h-full w-full bg-paper" />;
  if (layout === "desktop") return <Workbench {...p} />;
  return <Feed {...p} tab="doc" docHref={docHref} />;
}

const DEMO_FREE = 3;

export function DemoFeed() {
  const params = useSearchParams();
  // Three free sample reels, then the rest are locked: scrolling on hits the sign-up / upload gate.
  const items = useMemo(() => itemsFor({ ...SAMPLE_SPOOL, reels: SAMPLE_SPOOL.reels.map((r) => (r.index > DEMO_FREE ? { ...r, locked: true } : r)) }), []);
  const initial = Math.max(1, Math.min(SAMPLE_SPOOL.reels.length, Number(params.get("reel") ?? 1))) - 1;
  return <SpoolView items={items} viewer={null} docHref="/s/demo" initialIndex={initial} />;
}

/** One document: loading reel → reel 1 → paywall → the rest, as a feed (mobile) or a workbench (desktop). */
export function SpoolFeed({ id }: { id: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const upload = useUpload(id);
  const uploading = upload?.phase === "uploading" || upload?.phase === "starting";
  // The real loading screen is up: the instant "Unspooling" card hands over to it.
  useEffect(() => endLaunch(), []);
  const { spool, viewer, error, reload } = useSpool(id, { keepPolling: uploading });
  // Reel 1 playable (or the document failed): the card goes now, not at its minimum time. The minimum (12 s for a file,
  // 20 s for a topic) dates from when reel 1 took a minute or more; with reel 1 now playable in ~9-14 s it kept a ready
  // reel covered (and playing underneath) for up to ~10 s more, and an error card hidden behind it (Dec 13 visit log).
  const first = spool?.reels.find((r) => r.index === 1);
  const reelOneUp = Boolean(first && first.status === "ready" && !first.locked);
  const stopped = spool?.status === "failed" || upload?.phase === "error";
  useEffect(() => {
    if (reelOneUp || stopped) endLaunch(true);
  }, [reelOneUp, stopped]);
  // Opened (or reopened after the phone closed the tab) while its file never finished uploading: carry on uploading
  // it from the copy kept in the browser, instead of sitting on "Uploading" until it fails.
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current || !spool || spool.status !== "uploading" || upload) return;
    resumed.current = true;
    void resumeUpload(id);
  }, [spool, upload, id]);
  const initialReel = Math.max(1, Math.min(MAX_REELS, Number(params.get("reel") ?? 1))) - 1;

  // (A ?checkout=<plan> link used to start a purchase here on page load, with no click. Nothing links to it any more,
  // and a page that spends money must never start from a URL alone, so it's gone.)

  // Back from Stripe → confirm payment, refresh, and keep playing from the same reel.
  const sessionId = params.get("checkout_session");
  const verified = useRef(false);
  useEffect(() => {
    if (!sessionId || verified.current) return;
    verified.current = true;
    fetch("/api/checkout/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    })
      .then((r) => r.json())
      .then((b: { fulfilled?: boolean }) => {
        if (b.fulfilled) toast("Done. Your reels are unlocking.", 3500);
        reload();
        router.replace(`/s/${id}?reel=${initialReel + 1}`, { scroll: false });
      })
      .catch(() => reload());
  }, [sessionId, id, initialReel, reload, router]);

  const items = useMemo(() => itemsFor(spool), [spool]);

  if (error?.status === 404) {
    return (
      <div className="flex h-full flex-col justify-center bg-paper px-8">
        <div className="label">Not found</div>
        <h1 className="mt-3 font-display text-[38px] leading-[1.02]">This spool isn&apos;t here.</h1>
        <p className="mt-2 text-[15px] text-muted">It was deleted, or it belongs to another account.</p>
        <Link href="/" className="btn-primary mt-6 self-start px-5 py-2.5 text-[14px]">
          Upload a document
        </Link>
      </div>
    );
  }
  if (error?.status === 503) {
    return (
      <div className="flex h-full flex-col justify-center bg-paper px-8">
        <div className="label">Setup</div>
        <h1 className="mt-3 font-display text-[34px] leading-[1.05]">Not configured yet.</h1>
        <p className="mt-2 text-[15px] text-muted">{error.message}</p>
      </div>
    );
  }

  const preview = viewer !== null && !viewer.signedIn;
  return (
    <SpoolView
      items={items}
      viewer={viewer}
      docHref={`/s/${id}`}
      onPlayGate={preview ? () => askToSignUp(id) : undefined}
      initialIndex={initialReel}
      upload={upload}
      onIndexChange={(i) => {
        const url = new URL(window.location.href);
        url.searchParams.set("reel", String(i + 1));
        window.history.replaceState(window.history.state, "", url);
      }}
      onRetry={async () => {
        // The file never got there: send it again (we still have it), rather than asking the server to retry a
        // document it has no file for.
        if (upload?.phase === "error" && (retryUpload(id) || (await resumeUpload(id)))) return;
        await fetch(`/api/documents/${id}/retry`, { method: "POST" });
        reload();
      }}
      onDeleted={() => router.push("/studio")}
    />
  );
}

/** A signed-out visitor pressed play on their preview reel: sign up, attach the document to the account, play on. */
function askToSignUp(id: string) {
  openAuth("signup", {
    // back to this exact reel (?reel=N), not just the document
    next: `/s/${id}${window.location.search}`,
    onDone: () => void fetch("/api/auth/claim", { method: "POST" }).finally(() => window.location.reload()),
  });
}
