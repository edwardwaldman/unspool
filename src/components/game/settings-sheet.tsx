"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { setGameSettings, useGameSettings, type GameSettings } from "./game-settings";

/** The Game's settings pop-up: sound, difficulty, the closing walls and arrow-key speed. */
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
  const toggle = (key: "sound" | "walls", label: string, sub: string) => (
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
            className="relative w-full max-w-[380px] rounded-[26px] bg-surface px-5 pb-4 pt-5 shadow-[0_24px_70px_rgba(0,0,0,.55)]"
          >
            <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-paper text-muted hover:text-ink">
              <X size={17} strokeWidth={2} aria-hidden />
            </button>
            <h2 className="font-display text-[22px] text-ink">Game settings</h2>
            <div className="mt-2">
              {choice("difficulty", "Difficulty", [["easy", "Easy"], ["normal", "Normal"], ["hard", "Hard"]], "Free play only. The daily challenge has its own fixed rules.")}
              {toggle("walls", "Closing walls", "The walls slide in as your score climbs")}
              {toggle("sound", "Sound effects", "Blips, chimes and the game-over tune")}
              {choice("keySpeed", "Arrow key speed", [["slow", "Slow"], ["normal", "Normal"], ["fast", "Fast"]])}
            </div>
            <p className="mt-1 text-[12px] text-muted">Saved on this device.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
