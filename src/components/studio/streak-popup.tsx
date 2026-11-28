"use client";

import { Flame, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { streakDetails } from "./streak";

/** Tapping the streak chip: this week's days (a flame on each one studied), the best streak and how to keep it going. */
export function StreakPopup({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (typeof document === "undefined") return null;
  const d = open ? streakDetails() : null;
  return createPortal(
    <AnimatePresence>
      {open && d && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center px-5" key="streak">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
          <motion.div
            role="dialog"
            aria-modal
            aria-label="Your streak"
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="relative w-full max-w-[340px] rounded-[24px] bg-surface p-6 text-center shadow-[0_24px_70px_rgba(0,0,0,.55)]"
            data-testid="streak-popup"
          >
            <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-paper text-muted hover:text-ink">
              <X size={18} strokeWidth={2} aria-hidden />
            </button>
            <motion.div initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.05 }} className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#ff8b3d]/15">
              <Flame size={34} strokeWidth={2} className="fill-[#ff8b3d] text-[#ff8b3d]" aria-hidden />
            </motion.div>
            <div className="mt-3 font-display text-[28px] leading-none text-ink">{d.days}-day streak</div>
            <p className="mt-2 text-[13.5px] leading-snug text-muted">
              {d.doneToday ? `You've studied today. Come back tomorrow to make it ${d.days + 1}.` : "Watch a reel or answer today's Daily refresh to keep it going."}
            </p>
            {/* this week: a flame on each day studied */}
            <div className="mt-5 grid grid-cols-7 gap-1.5" aria-label="This week">
              {d.week.map((w, i) => (
                <div key={i} className="flex flex-col items-center gap-1.5">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-full ${w.done ? "bg-[#ff8b3d]/20" : "bg-paper"} ${w.isToday ? "ring-2 ring-thread/60" : ""}`}>
                    {w.done ? <Flame size={17} strokeWidth={2.2} className="fill-[#ff8b3d] text-[#ff8b3d]" aria-label="studied" /> : null}
                  </div>
                  <span className={`text-[11px] ${w.isToday ? "font-semibold text-ink" : "text-muted"}`}>{w.label}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-center gap-2 text-[13px] text-muted">
              Best: <span className="font-semibold text-ink">{d.best} {d.best === 1 ? "day" : "days"}</span>
            </div>
            <p className="mt-1 text-[11.5px] text-muted">Counted on this device.</p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
