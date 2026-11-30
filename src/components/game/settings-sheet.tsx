"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { DEFAULT_GAME_SETTINGS, setGameSettings, useGameSettings, type GameSettings } from "./game-settings";

/** The Game's settings pop-up: difficulty, speed, lives, spool size, pickups, twists, controls and sound. */
export function GameSettingsPopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useGameSettings();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const choice = <K extends keyof GameSettings>(key: K, label: string, options: [GameSettings[K], string][], note?: string) => (
    <div className="py-3">
      <div className="text-[14.5px] font-medium text-ink">{label}</div>
      <div className="mt-2 grid gap-1 rounded-full bg-paper p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }} role="radiogroup" aria-label={label}>
        {options.map(([v, text]) => (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={s[key] === v}
            onClick={() => setGameSettings({ [key]: v } as Partial<GameSettings>)}
            className={`rounded-full py-2 text-[13.5px] font-semibold transition-colors ${s[key] === v ? "bg-thread text-paper" : "text-muted hover:text-ink"}`}
          >
            {text}
          </button>
        ))}
      </div>
      {note && <p className="mt-1.5 text-[12px] text-muted">{note}</p>}
    </div>
  );
  const toggle = (key: "sound" | "walls" | "powerups" | "sway" | "fog" | "mirror" | "autoRestart" | "crushers" | "invincible", label: string, sub: string) => (
    <button type="button" role="switch" aria-checked={s[key]} onClick={() => setGameSettings({ [key]: !s[key] })} className="flex w-full items-center justify-between gap-3 py-3 text-left">
      <span>
        <span className="block text-[14.5px] font-medium text-ink">{label}</span>
        <span className="block text-[12.5px] text-muted">{sub}</span>
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${s[key] ? "bg-thread" : "bg-white/15"}`} aria-hidden>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-paper transition-transform ${s[key] ? "translate-x-6" : "translate-x-1"}`} />
      </span>
    </button>
  );

  const section = (t: string) => <div className="pb-1 pt-4 text-[11.5px] font-semibold uppercase tracking-[0.12em] text-thread">{t}</div>;

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => e.target === e.currentTarget && onClose()} data-testid="game-settings">
          <motion.div
            role="dialog"
            aria-modal
            aria-label="Game settings"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className="relative flex max-h-[86dvh] w-full max-w-[380px] flex-col overflow-hidden rounded-[26px] bg-surface shadow-[0_24px_70px_rgba(0,0,0,.55)]"
          >
            {/* Header and footer stay put; only the settings scroll between them (no "hole in the card") */}
            <div className="relative shrink-0 px-5 pb-3 pt-5">
              <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-paper text-muted hover:text-ink">
                <X size={17} strokeWidth={2} aria-hidden />
              </button>
              <h2 className="font-display text-[22px] text-ink">Game settings</h2>
              <p className="mt-1 pr-10 text-[12.5px] text-muted">Free play only. The daily challenge has its own fixed rules.</p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-2 [mask-image:linear-gradient(transparent,#000_14px,#000_calc(100%-14px),transparent)]">
              {section("Challenge")}
              {choice("difficulty", "Difficulty", [["easy", "Easy"], ["normal", "Normal"], ["hard", "Hard"]])}
              {choice("speed", "Game speed", [["chill", "Chill"], ["normal", "Normal"], ["turbo", "Turbo"]])}
              {choice("lives", "Lives", [[1, "1"], [3, "3"], [5, "5"]])}
              {choice("spool", "Spool size", [["small", "Small"], ["normal", "Normal"], ["big", "Big"]])}
              {section("Pickups")}
              {choice("gold", "Gold exam tips (+5)", [["rare", "Rare"], ["normal", "Normal"], ["lots", "Lots"]])}
              {toggle("powerups", "Power-ups", "Hearts and ⚡ blink can fall")}
              {section("Twists")}
              {toggle("walls", "Closing walls", "The walls slide in as your score climbs")}
              {toggle("crushers", "Crushers", "Bars fall with a gap: get under it or lose a life")}
              {toggle("sway", "Wobbly ideas", "Ideas sway side to side later on")}
              {toggle("fog", "Fog", "The top is hidden, so ideas appear late")}
              {toggle("mirror", "Mirror controls", "Left is right, right is left")}
              {toggle("invincible", "Invincible", "Nothing costs a life. Practice only: doesn't count towards your best")}
              {section("Controls and sound")}
              {choice("keySpeed", "Arrow key speed", [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]])}
              {toggle("sound", "Sound effects", "Blips, chimes and the game-over tune")}
              {toggle("autoRestart", "Auto restart", "Start the next round by itself after a game over")}
            </div>
            <div className="shrink-0 px-5 pb-4 pt-3 shadow-[0_-10px_20px_-12px_rgba(0,0,0,.6)]">
              <div className="flex gap-2">
                <button type="button" onClick={() => setGameSettings({ ...DEFAULT_GAME_SETTINGS })} className="flex-1 rounded-full bg-paper py-2.5 text-[13.5px] font-semibold text-muted hover:text-ink" data-testid="game-settings-reset">
                  Reset to defaults
                </button>
                <button type="button" onClick={onClose} className="flex-1 rounded-full bg-thread py-2.5 text-[13.5px] font-semibold text-paper hover:opacity-90" data-testid="game-settings-done">
                  Done
                </button>
              </div>
              <p className="mt-2 text-center text-[12px] text-muted">Saved on this device.</p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
