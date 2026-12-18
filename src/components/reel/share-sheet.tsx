"use client";

import { Check, Copy, Link2, Mail } from "lucide-react";
import { siImessage, siWhatsapp, siX } from "simple-icons";
import { useCallback, useEffect, useState } from "react";
import type { ReelDTO, SpoolDTO, ViewerDTO } from "@/lib/spool-types";
import { openAuth } from "../auth/auth-store";
import { ShareIcon } from "../ui/icons";
import { DOWNLOADS_ON, DownloadReelButton } from "./download-button";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { track } from "../analytics/track";
import { stripMarkup } from "@/lib/markup";

// The text people share: deleting every * # ^ ~ also took the ones that belong to the words ("the #1 cause" was
// shared as "the 1 cause", "C#" as "C"). stripMarkup removes only the highlight marks.
const plain = stripMarkup;

export function shareText(hook: string) {
  return `${plain(hook)} (made with Unspool)`;
}

/** Quick share targets for a link. */
export function shareTargets(url: string, text: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return [
    { id: "x", label: "X", href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
    { id: "sms", label: "Messages", href: `sms:?&body=${encodeURIComponent(`${text} ${url}`)}` },
    { id: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { id: "email", label: "Email", href: `mailto:?subject=${t}&body=${encodeURIComponent(`${text}\n\n${url}`)}` },
  ];
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    toast("Couldn't copy. Select the link and copy it.");
    return false;
  }
}

/** Copy, native share and quick targets for one link. */
export function ShareActions({ url, text }: { url: string; text: string }) {
  const [canNative, setCanNative] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(id);
  }, [copied]);
  useEffect(() => {
    const id = requestAnimationFrame(() => setCanNative(typeof navigator !== "undefined" && typeof navigator.share === "function"));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div>
      <div className="flex">
        <input readOnly value={url} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} className="field min-w-0 flex-1 px-3 py-2.5 font-mono text-[12.5px]" data-testid="share-url" />
        <button type="button" onClick={async () => { const ok = await copy(url); setCopied(ok); if (ok) track("share_copied"); }} aria-live="polite" className="-ml-px flex shrink-0 items-center gap-2 bg-thread px-4 text-[14px] font-semibold text-paper hover:opacity-90" data-testid="copy-link">
          {copied ? <Check size={15} strokeWidth={2.5} /> : <Copy size={15} strokeWidth={2} />} {copied ? "Copied link" : "Copy link"}
        </button>
      </div>
      {canNative && (
        <button
          type="button"
          onClick={() => navigator.share({ title: "Unspool", text, url }).then(() => track("share_native"), () => undefined)}
          className="btn-secondary mt-3 w-full py-2.5 text-[14px]"
        >
          <ShareIcon size={16} /> Share via…
        </button>
      )}
      <div className="mt-3 grid grid-cols-5 border-l border-t border-line">
        {shareTargets(url, text).map((t) => (
          <a
            key={t.id}
            href={t.href}
            target={t.id === "sms" || t.id === "email" ? undefined : "_blank"}
            rel="noopener noreferrer"
            onClick={() => track("share_app", t.id)}
            className="flex flex-col items-center gap-1.5 border-b border-r border-line px-1 py-3 text-[11.5px] text-muted transition-colors hover:text-ink"
          >
            <TargetGlyph id={t.id} />
            {t.label}
          </a>
        ))}
      </div>
    </div>
  );
}

// The real logos, as app-style tiles (shapes and colours from simple-icons; LinkedIn's isn't in it, so its "in" mark
// is drawn here).
function Tile({ bg, children }: { bg: string; children: React.ReactNode }) {
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-[10px]" style={{ background: bg }} aria-hidden>
      {children}
    </span>
  );
}
const Logo = ({ icon, size = 20 }: { icon: { path: string }; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="#fff" aria-hidden>
    <path d={icon.path} />
  </svg>
);

function TargetGlyph({ id }: { id: string }) {
  if (id === "x") return <Tile bg="#000"><Logo icon={siX} size={17} /></Tile>;
  if (id === "whatsapp") return <Tile bg={`#${siWhatsapp.hex}`}><Logo icon={siWhatsapp} /></Tile>;
  if (id === "sms") return <Tile bg={`#${siImessage.hex}`}><Logo icon={siImessage} /></Tile>;
  if (id === "linkedin")
    return (
      <Tile bg="#0A66C2">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden>
          <rect x="3.2" y="9" width="3.9" height="11.8" rx="0.4" />
          <circle cx="5.15" cy="5.1" r="2.25" />
          <path d="M9.6 9h3.7v1.65c.55-1 1.9-1.95 3.85-1.95 3.6 0 4.25 2.3 4.25 5.35v6.75h-3.9v-6c0-1.45-.05-3.2-2-3.2s-2.3 1.5-2.3 3.1v6.1H9.6z" />
        </svg>
      </Tile>
    );
  if (id === "email") return <Tile bg="#1E88E5"><Mail size={19} strokeWidth={2} color="#fff" /></Tile>;
  return null;
}

type State = { phase: "idle" | "none" | "loading" | "ready" | "error"; url?: string; slug?: string; error?: string; showTitle: boolean };

/**
 * Share the current reel. Only the document's owner can make a link, and only for a reel they can play;
 * the demo hands out the demo share. The link opens /r/<slug> for anyone, without an account.
 */
export function ShareSheet({
  open,
  onClose,
  spool,
  reel,
  viewer,
  publicUrl = false,
}: {
  open: boolean;
  onClose: () => void;
  spool: SpoolDTO;
  reel: ReelDTO;
  viewer: ViewerDTO | null;
  /** On a public share page: pass the page's own link along. */
  publicUrl?: boolean;
}) {
  // The document title is off until the owner turns it on (titles name contracts, patients, cases...).
  const [st, setSt] = useState<State>({ phase: "idle", showTitle: false });
  // Owner panel: who opens the share sheet (in the app, or on a shared reel's public page).
  useEffect(() => {
    if (open) track("share_opened", publicUrl ? "public page" : "app");
  }, [open, publicUrl]);
  const demo = Boolean(spool.demo) && !publicUrl;
  const passOn = publicUrl;
  const text = shareText(reel.hook);

  const request = useCallback(
    async (showTitle?: boolean) => {
      setSt((s) => ({ ...s, phase: "loading" }));
      try {
        const res = await fetch(`/api/reels/${reel.id}/share`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(showTitle === undefined ? {} : { showTitle }),
        });
        const b = (await res.json().catch(() => ({}))) as { share?: { slug: string; showTitle: boolean }; error?: string };
        if (!res.ok || !b.share) return setSt((s) => ({ ...s, phase: "error", error: b.error ?? "Couldn't make a link" }));
        setSt({ phase: "ready", url: `${window.location.origin}/r/${b.share.slug}`, slug: b.share.slug, showTitle: b.share.showTitle });
      } catch {
        setSt((s) => ({ ...s, phase: "error", error: "Couldn't make a link" }));
      }
    },
    [reel.id],
  );

  // Opening the sheet only looks for a link that already exists: a public link is made when the owner asks for one
  // (it used to be created the moment the sheet opened, title showing).
  const load = useCallback(async () => {
    setSt((s) => ({ ...s, phase: "loading" }));
    const res = await fetch(`/api/reels/${reel.id}/share`).catch(() => null);
    const b = res ? ((await res.json().catch(() => ({}))) as { shares?: { slug: string; showTitle: boolean }[] }) : {};
    const live = b.shares?.[0];
    setSt(live ? { phase: "ready", url: `${window.location.origin}/r/${live.slug}`, slug: live.slug, showTitle: live.showTitle } : { phase: "none", showTitle: false });
  }, [reel.id]);

  /** Turn the link off (phones and iPads had no way to: the list of links was only in the desktop workbench). */
  const turnOff = async () => {
    if (!st.slug || !window.confirm("Turn off this link? Anyone who has it won't be able to watch the reel any more.")) return;
    const res = await fetch(`/api/reels/${reel.id}/share?slug=${encodeURIComponent(st.slug)}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) setSt({ phase: "none", showTitle: false });
    else setSt((s) => ({ ...s, phase: "error", error: "Couldn't turn the link off. Try again." }));
  };

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      if (passOn) setSt({ phase: "ready", url: `${window.location.origin}${window.location.pathname}`, showTitle: true });
      else if (demo) setSt({ phase: "ready", url: `${window.location.origin}/r/demo`, showTitle: true });
      else if (viewer?.signedIn && !reel.locked) void load();
      else setSt({ phase: "idle", showTitle: false });
    });
    return () => cancelAnimationFrame(id);
  }, [open, demo, passOn, viewer?.signedIn, reel.id, reel.locked, load]);

  return (
    <Sheet open={open} onClose={onClose} label="Share this reel">
      <div data-testid="share-sheet">
        <div className="flex items-center gap-2 text-[13px] text-muted">
          <Link2 size={15} strokeWidth={1.75} /> Share this reel
        </div>
        <p className="mt-2 line-clamp-2 font-display text-[20px] leading-[1.15] text-ink">{plain(reel.hook)}</p>
        <p className="mt-1.5 text-[13px] text-muted">Anyone with the link can watch this one reel. Not the rest of the document, and not the file.</p>
        <div className="mt-4">
          {reel.locked ? (
            <p className="text-[14px] text-muted">Locked reels can&apos;t be shared. Unlock it first.</p>
          ) : !demo && !passOn && !viewer?.signedIn ? (
            <div>
              <p className="text-[14px] text-ink/85">Save this spool to a free account to get a share link.</p>
              <button type="button" onClick={() => openAuth("signup")} className="btn-primary mt-3 w-full py-2.5 text-[14px]">
                Create a free account
              </button>
            </div>
          ) : st.phase === "ready" && st.url ? (
            <>
              <ShareActions url={st.url} text={text} />
              {st.slug && (
                <button type="button" onClick={turnOff} className="mt-2.5 text-[13px] font-semibold text-muted underline underline-offset-4 hover:text-coral" data-testid="share-off">
                  Turn off this link
                </button>
              )}
            </>
          ) : st.phase === "none" ? (
            <button type="button" onClick={() => request(st.showTitle)} className="btn-primary w-full py-2.5 text-[14px]" data-testid="share-create">
              Create a link
            </button>
          ) : st.phase === "error" ? (
            <div>
              <p className="text-[14px] text-coral">{st.error}</p>
              <button type="button" onClick={() => request()} className="btn-secondary mt-3 px-4 py-2 text-[14px]">
                Try again
              </button>
            </div>
          ) : (
            <div className="shimmer h-[42px] w-full" aria-label="Making a link" />
          )}
        </div>
        {/* Download it as a video file (your own, playable reels) */}
        {DOWNLOADS_ON && !demo && !passOn && viewer?.signedIn && !reel.locked && (
          <div className="mt-4 border-t border-line pt-4">
            <DownloadReelButton reelId={reel.id} />
          </div>
        )}
        {demo ? (
          <p className="mt-4 text-[12.5px] text-muted">This is the sample spool. Upload your own document to share your reels.</p>
        ) : (
          !passOn &&
          viewer?.signedIn &&
          !reel.locked && (
            <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-[13.5px] text-ink/85">
              <input
                type="checkbox"
                checked={st.showTitle}
                disabled={st.phase === "loading"}
                onChange={(e) => (st.phase === "ready" ? request(e.target.checked) : setSt((s) => ({ ...s, showTitle: e.target.checked })))}
                className="h-4 w-4 accent-[var(--thread)]"
              />
              Show document title
            </label>
          )
        )}
      </div>
    </Sheet>
  );
}
