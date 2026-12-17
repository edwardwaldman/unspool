"use client";

import { Flame, Snowflake } from "lucide-react";
import { useState } from "react";
import { addDays, type StreakState } from "@/lib/streak";
import { useSwitches } from "./switches";
import { useAccountStreak } from "./study-day";

/** What the chip's note says about forgiven days (one missed day a week is forgiven automatically). */
export function freezeNote(s: StreakState): string {
  if (s.frozen[0] === addDays(s.asOf, -1)) return s.today ? "Yesterday was missed and forgiven." : "Yesterday was missed and forgiven. Study today to keep it going.";
  return s.freezeReady ? "Miss a day and it's forgiven automatically, once a week." : "This week's forgiven day is used, so a missed day now ends the streak.";
}

/**
 * The account streak as a small chip for the Studio or the library (switch streak; never on the paywall). Draws
 * `fallback` (the device streak chip) while the switch is off, signed out, or the streak can't be read, so nothing
 * changes until it is on and working. Tapping it shows the best run and how forgiving works.
 */
export function AccountStreakChip({ fallback = null, minDays = 2 }: { fallback?: React.ReactNode; minDays?: number }) {
  const sw = useSwitches();
  const streak = useAccountStreak(sw.streak);
  const [open, setOpen] = useState(false);
  if (!streak) return <>{fallback}</>;
  if (streak.days < minDays) return null;
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line py-1 pl-2 pr-2.5 text-[12px] transition-colors hover:border-[#ff8b3d]"
        aria-label={`${streak.days}-day streak${streak.today ? ", today counts" : ""}. ${freezeNote(streak)}`}
        data-testid="account-streak"
      >
        <Flame size={13} strokeWidth={2.2} className="fill-[#ff8b3d] text-[#ff8b3d]" aria-hidden />
        <span className="font-semibold text-ink">{streak.days}-day streak</span>
        {streak.freezeReady && <Snowflake size={12} strokeWidth={2.2} className="text-[#8fd3ff]" aria-hidden />}
      </button>
      {open && (
        <span role="status" className="absolute right-0 top-[calc(100%+6px)] z-30 w-[232px] rounded-[14px] border border-line bg-surface p-3 text-left text-[12.5px] leading-snug text-muted shadow-[0_12px_30px_rgba(0,0,0,.35)]" data-testid="account-streak-note">
          <span className="block font-semibold text-ink">{streak.today ? "Today counts." : "Watch a reel or answer a quiz today to keep it."}</span>
          <span className="mt-1 block">{freezeNote(streak)}</span>
          <span className="mt-1.5 block">
            Best: <span className="font-semibold text-ink">{streak.best} {streak.best === 1 ? "day" : "days"}</span>
          </span>
        </span>
      )}
    </span>
  );
}
