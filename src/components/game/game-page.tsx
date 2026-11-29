"use client";

import { Check, Settings } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { track } from "../analytics/track";
import { ThreadGame } from "../reel/thread-game";
import type { Difficulty } from "./game-settings";
import { GameSettingsPopup } from "./settings-sheet";

// "Catch the key ideas" on its own page, plus one small daily challenge: a target score for today (the same for
// everyone, picked from the Eastern date), today's best, and how many days in a row it's been beaten.
const KEY = "unspool_game_daily";
type Saved = { day: string; best: number; done: boolean; streak: number; lastDone: string | null };

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const yesterday = () => new Date(Date.now() - 864e5).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/** Today's target: 15 to 35 points, steady for the whole day. */
function targetFor(day: string) {
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 15 + (h % 5) * 5;
}

function read(): Saved {
  const day = today();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    if (s && typeof s.day === "string") {
      if (s.day === day) return s;
      // A new day: keep the streak only if yesterday's was beaten.
      return { day, best: 0, done: false, streak: s.lastDone === yesterday() || s.lastDone === day ? s.streak : 0, lastDone: s.lastDone };
    }
  } catch {}
  return { day, best: 0, done: false, streak: 0, lastDone: null };
}

export function GamePage() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSaved(read()), 0);
    return () => window.clearTimeout(t);
  }, []);
  const target = targetFor(saved?.day ?? today());

  const onOver = useCallback(
    (score: number, difficulty: Difficulty) => {
      // Easy rounds are just for fun: the daily challenge counts on Normal and Hard.
      if (difficulty === "easy") return;
      const s = read();
      const next = { ...s, best: Math.max(s.best, score) };
      if (!s.done && score >= targetFor(s.day)) {
        next.done = true;
        next.streak = s.lastDone === yesterday() ? s.streak + 1 : 1;
        next.lastDone = s.day;
        track("game_daily_done", `${score}/${targetFor(s.day)}`);
      }
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      setSaved(next);
    },
    [],
  );

  const pct = saved ? Math.min(100, Math.round((saved.best / target) * 100)) : 0;
  return (
    <div className="safe-bottom flex h-full w-full flex-col overflow-y-auto bg-paper" data-testid="game-page">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4">
        <Link href="/" aria-label="Back" className="-ml-2 flex h-10 w-10 items-center justify-center text-muted hover:text-ink">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <span className="text-[16px] font-semibold text-ink">Game</span>
        <button type="button" onClick={() => setSettingsOpen(true)} aria-label="Game settings" className="-mr-2 ml-auto flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-ink" data-testid="game-settings-open">
          <Settings size={20} strokeWidth={2} aria-hidden />
        </button>
      </div>
      <GameSettingsPopup open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <div className="mx-auto w-full max-w-[560px] px-4 pb-8 pt-5">
        {/* Daily challenge */}
        <section className="rounded-[20px] border border-line bg-surface p-4" data-testid="game-daily">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-thread">Daily challenge</span>
            {saved && saved.streak > 0 && <span className="text-[12.5px] text-muted">{saved.streak} {saved.streak === 1 ? "day" : "days"} in a row</span>}
          </div>
          <p className="mt-1.5 text-[17px] font-semibold text-ink">
            Score {target} in one round
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-thread transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-[13px]">
            <span className="text-muted">
              Today&apos;s best <span className="font-mono font-semibold text-ink">{saved?.best ?? 0}</span>
            </span>
            {saved?.done ? (
              <span className="inline-flex items-center gap-1 font-semibold text-thread" data-testid="game-daily-done">
                <Check size={15} strokeWidth={2.6} aria-hidden /> Done for today
              </span>
            ) : (
              <span className="text-muted">{Math.max(0, target - (saved?.best ?? 0))} to go</span>
            )}
          </div>
        </section>

        <ThreadGame height={420} onOver={onOver} className="mt-4" />
        <p className="mt-3 text-center text-[12.5px] text-muted">Slide (or use the arrow keys) to catch the key ideas. Dodge the scrolls, grab the gold tips, and watch the walls.</p>
      </div>
    </div>
  );
}
