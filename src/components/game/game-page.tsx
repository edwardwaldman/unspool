"use client";

import { Check, Settings } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { track } from "../analytics/track";
import { ThreadGame } from "../reel/thread-game";
import { dailyFor } from "./daily";
import { GameSettingsPopup } from "./settings-sheet";

// "Catch the key ideas" on its own page. Two ways to play: the daily challenge (the same fixed rules and target
// for everyone today: a difficulty plus two random twists) or free play with your own settings.
const KEY = "unspool_game_daily";
type Saved = { day: string; best: number; done: boolean; streak: number; lastDone: string | null };

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
const yesterday = () => new Date(Date.now() - 864e5).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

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

const DIFF_LABEL = { easy: "Easy", normal: "Normal", hard: "Hard" } as const;

export function GamePage() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mode, setMode] = useState<"daily" | "free">("free");
  useEffect(() => {
    const t = window.setTimeout(() => setSaved(read()), 0);
    return () => window.clearTimeout(t);
  }, []);
  const daily = useMemo(() => dailyFor(saved?.day ?? today()), [saved?.day]);

  const onOver = useCallback(
    (score: number) => {
      if (mode !== "daily") return; // free play is just for fun
      const s = read();
      const d = dailyFor(s.day);
      const next = { ...s, best: Math.max(s.best, score) };
      if (!s.done && score >= d.target) {
        next.done = true;
        next.streak = s.lastDone === yesterday() ? s.streak + 1 : 1;
        next.lastDone = s.day;
        track("game_daily_done", `${score}/${d.target}`);
      }
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      setSaved(next);
    },
    [mode],
  );

  const pct = saved ? Math.min(100, Math.round((saved.best / daily.target) * 100)) : 0;
  const chip = "rounded-full bg-paper px-2.5 py-1 text-[12px] font-semibold";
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
        {/* Daily challenge: fixed rules for today */}
        <section className={`rounded-[20px] border bg-surface p-4 transition-colors ${mode === "daily" ? "border-thread/60" : "border-line"}`} data-testid="game-daily">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-thread">Daily challenge</span>
            {saved && saved.streak > 0 && <span className="text-[12.5px] text-muted">{saved.streak} {saved.streak === 1 ? "day" : "days"} in a row</span>}
          </div>
          <p className="mt-1.5 text-[17px] font-semibold text-ink">Score {daily.target} in one round</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5" data-testid="game-twists">
            <span className={`${chip} ${daily.difficulty === "hard" ? "text-coral" : "text-ink"}`}>{DIFF_LABEL[daily.difficulty]}</span>
            {daily.twists.map((t) => (
              <span key={t.id} className={`${chip} text-thread`} title={t.note}>
                {t.name}
              </span>
            ))}
          </div>
          <ul className="mt-2 space-y-0.5 text-[12.5px] leading-snug text-muted">
            {daily.twists.map((t) => (
              <li key={t.id}>
                <span className="text-ink">{t.name}:</span> {t.note}
              </li>
            ))}
          </ul>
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
              <span className="text-muted">{Math.max(0, daily.target - (saved?.best ?? 0))} to go</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === "daily" ? "free" : "daily"));
              if (mode !== "daily") track("game_open", "daily");
            }}
            className={`mt-3 min-h-[46px] w-full rounded-full text-[15px] font-semibold transition-opacity hover:opacity-90 ${mode === "daily" ? "bg-paper text-ink" : "bg-thread text-paper"}`}
            data-testid="game-mode"
          >
            {mode === "daily" ? "Back to free play" : saved?.done ? "Play today's challenge again" : "Play today's challenge"}
          </button>
        </section>

        <div className="mt-4 flex items-center justify-between px-1 text-[12.5px]">
          <span className="font-semibold text-ink">{mode === "daily" ? "Today's challenge" : "Free play"}</span>
          <span className="text-muted">{mode === "daily" ? "Fixed rules, your settings are paused" : "Using your settings"}</span>
        </div>
        <ThreadGame key={mode} autoStart={false} height={420} onOver={onOver} rules={mode === "daily" ? daily.rules : undefined} className="mt-2" />
        <p className="mt-3 text-center text-[12.5px] text-muted">Slide (or use the arrow keys) to catch the key ideas. Dodge the scrolls, grab the gold tips, and watch the walls.</p>
      </div>
    </div>
  );
}
