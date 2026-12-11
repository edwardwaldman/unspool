"use client";

import { signOutHere } from "../auth/leave-device";
import { X } from "lucide-react";

import Link from "next/link";
import { useState } from "react";
import { openAccount } from "../account/account-store";
import { SOCIALS } from "../shell/social-links";
import { track } from "../analytics/track";
import { NotifyToggle } from "../push/notify-ui";
import { getPrefs, setPrefs, usePrefs } from "../reel/prefs";
import { AnimatePresence, motion } from "motion/react";
import { useLooksLikeOwner } from "@/lib/owner-client";

const SPEEDS = [1, 1.25, 1.5, 2] as const;

/**
 * The phone Studio's menu button (☰, where the account initial used to be): account settings and playback
 * preferences in a sheet, with Log out at the bottom.
 */
export function AccountMenu({ email, name, onReelStyle }: { email?: string | null; /** First name from the account, shown at the top. */ name?: string | null; /** Opens the Reel style sheet. */ onReelStyle?: () => void }) {
  const [open, setOpen] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // The owner's way in on a phone or iPad, where Studio has no top bar (owner's call, Dec 10 2026). Only a hint for
  // showing the row; /owner itself checks for real (lib/viewer.ts).
  const owner = useLooksLikeOwner(email);
  const prefs = usePrefs();
  const close = () => setOpen(false);
  const row = "mx-2 flex w-[calc(100%-1rem)] items-center justify-between rounded-[14px] px-3 py-3.5 text-left text-[15px] text-ink transition-colors hover:bg-white/[0.04]";
  const label = (t: string, tone = "text-muted") => <div className={`px-5 pb-1 pt-3 text-[12px] font-semibold uppercase tracking-[0.12em] ${tone}`}>{t}</div>;
  const toggle = (on: boolean) => (
    <span className={`relative h-6 w-10 rounded-full transition-colors ${on ? "bg-thread" : "bg-line"}`} aria-hidden>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-paper transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
    </span>
  );
  const logOut = async () => {
    setLeaving(true);
    await signOutHere();
    // A full load, so nothing from the account stays on screen.
    window.location.replace("/");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Menu"
        className="flex h-11 w-11 items-center justify-center text-ink transition-transform active:scale-95"
        data-testid="account-menu"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {/* Slides in from the right */}
      <AnimatePresence>
        {open && (
          <motion.div key="menu" className="fixed inset-0 z-[70]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <button type="button" aria-label="Close menu" onClick={close} className="absolute inset-0 bg-black/55" data-no-press />
            <motion.aside
              role="dialog"
              aria-label="Menu"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
              className="safe-bottom absolute inset-y-0 right-0 flex w-[86%] max-w-[360px] flex-col overflow-hidden rounded-l-[28px] bg-paper shadow-[-20px_0_50px_rgba(0,0,0,0.45)]"
            >
              <div className="flex h-16 shrink-0 items-center justify-between px-5 pt-2">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-thread font-display text-[17px] text-paper" aria-hidden>
                    {(name || email || "U").trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="truncate font-display text-[19px] text-ink">{name || "Your account"}</span>
                </span>
                <button type="button" onClick={close} aria-label="Close menu" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full bg-surface text-muted">
                  <X size={20} strokeWidth={2} aria-hidden />
                </button>
              </div>
        <div className="flex-1 overflow-y-auto pb-2">
          <div className="mx-3 rounded-[20px] bg-surface/70 py-1">
            {label("Account")}
            {owner && (
              <Link href="/owner" className={row} onClick={close} data-testid="menu-owner">
                <span className="text-thread">Owner panel</span> <span aria-hidden className="text-muted">›</span>
              </Link>
            )}
            <button type="button" className={row} onClick={() => (close(), openAccount())}>
              <span>
                <span className="block">Manage account</span>
                <span className="block text-[12.5px] text-muted">Password, email, invite friends</span>
              </span>
              <span aria-hidden className="text-muted">›</span>
            </button>
            <Link href="/pricing" className={row} onClick={close}>
              Plan & billing <span aria-hidden className="text-muted">›</span>
            </Link>
            {onReelStyle && (
              <button type="button" className={row} onClick={() => (close(), onReelStyle())}>
                Reel style <span aria-hidden className="text-muted">›</span>
              </button>
            )}
            <Link href="/teams/app" className={row} onClick={close} data-testid="menu-teams">
              <span>
                <span className="block">Your team</span>
                <span className="block text-[12.5px] text-muted">Train a team with reels and see who finished</span>
              </span>
              <span aria-hidden className="text-muted">›</span>
            </Link>
          </div>

          <div className="mx-3 mt-3 rounded-[20px] bg-surface/70 py-1">
            {label("Preferences")}
            <NotifyToggle row={row} />
            <button type="button" className={row} onClick={() => setPrefs({ muted: !getPrefs().muted, autoMuted: false })} aria-pressed={!prefs.muted}>
              Sound {toggle(!prefs.muted)}
            </button>
            <button type="button" className={row} onClick={() => setPrefs({ music: !getPrefs().music })} aria-pressed={prefs.music}>
              Background music {toggle(prefs.music)}
            </button>
            <button
              type="button"
              className={row}
              onClick={() => setPrefs({ speed: SPEEDS[(SPEEDS.indexOf(getPrefs().speed) + 1) % SPEEDS.length] })}
            >
              Playback speed <span className="font-mono text-[14px] text-thread">{prefs.speed}x</span>
            </button>
            <button type="button" className={row} onClick={() => setPrefs({ deviceVoice: !getPrefs().deviceVoice })} aria-pressed={prefs.deviceVoice}>
              Read aloud when a reel has no voiceover {toggle(prefs.deviceVoice)}
            </button>
          </div>

          <div className="mx-3 mt-3 rounded-[20px] bg-surface/70 py-1">
            {label("Help & legal")}
            <a href="mailto:hello@unspool.cc" className={row}>
              Help <span className="text-[13px] text-muted">hello@unspool.cc</span>
            </a>
            <Link href="/terms" className={row} onClick={close}>
              Terms <span aria-hidden className="text-muted">›</span>
            </Link>
            <Link href="/privacy" className={row} onClick={close}>
              Privacy <span aria-hidden className="text-muted">›</span>
            </Link>
          </div>

          <div className="mx-3 mt-3 rounded-[20px] bg-surface/70 py-1">
            {label("Advanced")}
            <button
              type="button"
              className={row}
              onClick={() => {
                if (!window.confirm("Put sound, music, speed and read-aloud back to their defaults?")) return;
                setPrefs({ muted: false, autoMuted: false, speed: 1, boost: false, music: true, deviceVoice: false });
              }}
            >
              <span>
                <span className="block">Reset preferences</span>
                <span className="block text-[12.5px] text-muted">Sound, music, speed and read-aloud</span>
              </span>
            </button>
            <button type="button" className={row} onClick={() => (close(), openAccount("delete"))} data-testid="menu-delete-account">
              <span>
                <span className="block text-coral">Delete account</span>
                <span className="block text-[12.5px] text-muted">Your documents, reels and credits, for good</span>
              </span>
              <span aria-hidden className="text-muted">›</span>
            </button>
          </div>

          <div className="mt-4 px-5 pt-1">
            {!confirmOut ? (
              <button
                type="button"
                onClick={() => setConfirmOut(true)}
                className="min-h-[50px] w-full rounded-full bg-coral/[0.1] text-[15px] font-semibold text-coral transition-colors hover:bg-coral/[0.16]"
                data-testid="log-out"
              >
                Log out
              </button>
            ) : (
              <div className="rounded-[18px] bg-coral/[0.06] p-3" data-testid="log-out-confirm">
                <p className="text-center text-[14.5px] font-semibold text-ink">Are you sure you want to log out?</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => setConfirmOut(false)} disabled={leaving} className="min-h-[46px] flex-1 rounded-full bg-surface text-[14.5px] font-semibold text-ink hover:bg-white/[0.06] disabled:opacity-60" data-testid="log-out-cancel">
                    Cancel
                  </button>
                  <button type="button" onClick={logOut} disabled={leaving} className="min-h-[46px] flex-1 rounded-full bg-coral text-[14.5px] font-semibold text-paper disabled:opacity-60" data-testid="log-out-yes">
                    {leaving ? "Logging out…" : "Log out"}
                  </button>
                </div>
              </div>
            )}
            {email && <p className="mt-2 truncate text-center text-[12px] text-muted">Signed in as {email}</p>}
          </div>

          {/* Follow us: Unspool's social profiles */}
          <div className="mx-3 mt-4 rounded-[20px] bg-surface/70 pb-4">
            {label("Follow us")}
            <div className="mt-1 flex justify-around px-3" data-testid="menu-socials">
              {SOCIALS.map((so) => (
                <a
                  key={so.name}
                  href={so.href}
                  target="_blank"
                  rel="noopener noreferrer me"
                  aria-label={`Unspool on ${so.name}`}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-paper text-ink transition-colors hover:text-thread"
                >
                  <svg viewBox="0 0 24 24" width={20} height={20} fill="currentColor" aria-hidden>
                    <path d={so.path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {/* Game and About, at the very bottom */}
          <div className="mx-3 mt-4 rounded-[20px] bg-surface/70 py-1">
            <Link href="/game" className={row} onClick={() => (track("game_open"), close())} data-testid="menu-game">
              <span>
                <span className="block">Game</span>
                <span className="block text-[12.5px] text-muted">Catch the key ideas, plus a daily challenge</span>
              </span>
              <span aria-hidden className="text-muted">›</span>
            </Link>
            <Link href="/about" className={row} onClick={close} data-testid="menu-about">
              <span>
                <span className="block">About Unspool</span>
                <span className="block text-[12.5px] text-muted">What it is and how it works</span>
              </span>
              <span aria-hidden className="text-muted">›</span>
            </Link>
          </div>
        </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
