"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLooksLikeOwner } from "@/lib/owner-client";
import { Wordmark } from "../ui/icons";
import { FreeBanner } from "./free-banner";
import { AccountModal } from "../account/account-modal";
import { openAccount } from "../account/account-store";
import { AuthModal } from "../auth/auth-modal";
import { openAuth } from "../auth/auth-store";
import { useSessionUser } from "../auth/use-session";
import { Toaster } from "../ui/toast";
import { StaleGuard } from "./stale-guard";
import { FILE_ACCEPT, ResumeStashedUpload, useUploader } from "../upload/use-uploader";

const TOP_LINKS: [string, string, string][] = [
  ["about", "/about", "How it works"],
  ["terms", "/terms", "Terms"],
  ["privacy", "/privacy", "Privacy"],
  ["pricing", "/pricing", "Pricing"],
  ["teams", "/teams", "Teams"],
];

export type NavKey = "home" | "reels" | "library" | "profile" | "none";

function useFilePicker() {
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploader();
  const el = (
    <input
      ref={input}
      type="file"
      accept={FILE_ACCEPT}
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) void upload(f);
      }}
    />
  );
  return { open: () => input.current?.click(), el, upload };
}


/**
 * App chrome. Desktop: slim left sidebar + content centered as a tall phone column (TikTok web).
 * Mobile: full-bleed content under the same top bar.
 */
export function AppShell({
  active,
  children,
  feed = false,
  workbench = false,
  noTopBar = false,
}: {
  /** No top bar at all (the owner panel has its own header). */
  noTopBar?: boolean;
  active: NavKey;
  children: React.ReactNode;
  feed?: boolean;
  /** One document: full-bleed feed on mobile, a full-width workbench under a fixed top bar on desktop. */
  workbench?: boolean;
}) {
  const picker = useFilePicker();
  const user = useSessionUser();
  const isOwner = useLooksLikeOwner(user ? user.email : null);
  const [dragging, setDragging] = useState(false);
  // The "Drop to unspool it." cover goes when the drag ends anywhere (dropped elsewhere, Esc, out of the window): it only
  // went on a drop here or a dragleave on the shell itself, which its children almost cover, so a drag taken back out of
  // the window or cancelled left the page covered until a reload. A drag over the page repeats dragover every few
  // hundred milliseconds, so a quiet second means it's over (the browser doesn't always say so when Esc cancels it).
  const dragQuiet = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!dragging) return;
    const stop = () => setDragging(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && stop();
    const onOver = () => {
      clearTimeout(dragQuiet.current);
      dragQuiet.current = setTimeout(stop, 1500);
    };
    onOver();
    window.addEventListener("dragend", stop);
    window.addEventListener("drop", stop);
    window.addEventListener("keydown", onKey);
    window.addEventListener("dragover", onOver);
    return () => {
      clearTimeout(dragQuiet.current);
      window.removeEventListener("dragend", stop);
      window.removeEventListener("drop", stop);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("dragover", onOver);
    };
  }, [dragging]);
  // The top bar stays out of the way until the visitor scrolls (or tries to).
  const [barShown, setBarShownState] = useState(false);
  // Scroll and wheel events fire many times a frame: only touch React state when the answer changes.
  const barShownRef = useRef(false);
  const setBarShown = (v: boolean) => {
    if (barShownRef.current === v) return;
    barShownRef.current = v;
    setBarShownState(v);
  };
  // True while the bar is in only because keyboard focus landed on it (not because of a scroll).
  const shownByFocus = useRef(false);
  // The content's scroller, to tell whether the page is still at the top.
  const mainRef = useRef<HTMLElement>(null);

  return (
    <div
      className={`flex h-[100dvh] w-full flex-col overflow-hidden bg-paper ${workbench ? "lg:pt-16 ipad:lg:pt-0" : ""}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        // Off the page (nothing under the pointer: out of the window) or onto something outside the shell. Moving from
        // one of its children to another fires dragleave too, with that child as relatedTarget: that's still over it.
        const to = e.relatedTarget;
        if (!(to instanceof Node) || !e.currentTarget.contains(to)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void picker.upload(f);
      }}
    >
      {picker.el}
      {/* On phones the reel screens fill the frame (their tabs sit at the very top) and carry their own upgrade
          prompts, so the banner is desktop-only there. On reel screens it sits in the page flow and pushes the reels
          down; floating over them, it covered their "This doc | All spools" tabs (iPad). */}
      {feed || workbench ? (
        <div className="relative z-30 hidden shrink-0 lg:block">
          <FreeBanner signedIn={Boolean(user)} />
        </div>
      ) : (
        // In the page flow here too: floating, it covered the top of the page (the Library's header).
        <div className="relative z-30 shrink-0">
          <FreeBanner signedIn={Boolean(user)} />
        </div>
      )}

      {/* Top bar: slides in once you scroll */}
      {!noTopBar && (
      <header
        className={`fixed inset-x-0 top-0 z-40 h-16 ipad:h-20 items-center gap-8 border-b border-line bg-paper px-5 transition-transform duration-300 lg:px-10 ${
          feed || workbench ? `hidden lg:flex ${workbench ? "ipad:lg:hidden" : ""}` : "flex"
        } ${barShown || workbench ? "translate-y-0" : "-translate-y-full"}`}
        // Tabbing onto its links brings the bar in: they were focusable while it sat off screen, so keyboard focus
        // went somewhere nobody could see (WCAG 2.4.7 / 2.4.11). Tabbing on past it, still at the top of the page, sends
        // it away again: left in, it covered the next stop, the landing's own logo link under it.
        onFocusCapture={() => {
          if (!barShownRef.current) shownByFocus.current = true;
          setBarShown(true);
        }}
        onBlurCapture={(e) => {
          if (!shownByFocus.current || e.currentTarget.contains(e.relatedTarget)) return;
          shownByFocus.current = false;
          if ((mainRef.current?.scrollTop ?? 0) <= 12) setBarShown(false);
        }}
      >
        <Link href="/" className="inline-block origin-left ipad:scale-[1.35]">
          <Wordmark size={24} />
        </Link>
        <nav className="ml-auto hidden items-center gap-7 text-[14px] ipad:text-[17px] md:flex">
          {TOP_LINKS.map(([key, href, label]) => (
            <Link key={href} href={href} className={active === key ? "text-ink" : "text-muted hover:text-ink"}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-6">
          {user ? (
            <>
              {isOwner && (
                <Link href="/owner" className="px-3 py-2 text-[14px] ipad:text-[17px] text-thread hover:text-ink">
                  Owner panel
                </Link>
              )}
              <Link href="/studio" className="px-3 py-2 text-[14px] ipad:text-[17px] text-muted hover:text-ink">
                Studio
              </Link>
              <button type="button" onClick={openAccount} className="btn-secondary px-4 py-2 text-[14px] ipad:text-[17px]">
                Account
              </button>
            </>
          ) : user === false ? (
            <>
              {/* 44px tall: the bar's main actions (they were 37 and 39px) */}
              <button type="button" onClick={() => openAuth("login")} className="min-h-[44px] px-3 py-2 text-[14px] ipad:text-[17px] text-muted hover:text-ink">
                Log in
              </button>
              <button type="button" onClick={() => openAuth("signup")} className="btn-primary min-h-[44px] px-4 py-2 text-[14px] ipad:text-[17px]">
                Sign up
              </button>
            </>
          ) : null}
        </div>
      </header>
      )}

      {/* Content */}
      <main
        ref={mainRef}
        className={`relative flex min-h-0 min-w-0 flex-1 ${workbench ? "" : feed ? "items-center justify-center lg:py-5" : "overflow-y-auto"}`}
        onScroll={(e) => setBarShown(e.currentTarget.scrollTop > 12)}
        onWheel={(e) => {
          if (e.deltaY > 4) setBarShown(true);
          else if (e.deltaY < -4 && e.currentTarget.scrollTop <= 12) setBarShown(false);
        }}
      >
        {workbench ? (
          <div className="relative h-full w-full overflow-hidden">{children}</div>
        ) : feed ? (
          <div className="relative h-full w-full overflow-hidden lg:aspect-[9/16] lg:h-full lg:w-auto lg:overflow-visible">
            <div className="h-full w-full lg:border lg:border-line">{children}</div>
          </div>
        ) : (
          // min-w-0: a flex item may otherwise grow to its content's natural width, and iPhone Safari counts a truncated
          // line's full length there, so a long ad hook made the owner's schedule page scroll sideways.
          <div className="w-full min-w-0">{children}</div>
        )}
      </main>


      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-paper/85">
          <div className="border border-dashed border-thread px-12 py-12 text-center">
            <div className="label">Release to upload</div>
            <div className="mt-2 font-display text-[32px] leading-none">Drop to unspool it.</div>
          </div>
        </div>
      )}
      <AuthModal />
      <AccountModal />
      <ResumeStashedUpload />
      <StaleGuard />
      <Toaster />
    </div>
  );
}

export { useFilePicker };
