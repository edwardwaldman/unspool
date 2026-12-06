"use client";

import { AnimatePresence, motion } from "motion/react";
import { useSyncExternalStore } from "react";

type Toast = { id: number; text: string; slot?: string; timer: ReturnType<typeof setTimeout> };
let toasts: Toast[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
/** At most this many on screen: tapping fast stacked five over the captions and the side buttons. */
const MAX_TOASTS = 2;

/**
 * Show a short message. The same text again only keeps the one on screen up longer (no pile of "Link copied"), and
 * a toast with a `slot` replaces the last one in that slot, so a toggle tapped fast shows only where it ended up.
 */
export function toast(text: string, ms = 2600, opts: { slot?: string } = {}) {
  const slot = opts.slot;
  const same = toasts.find((x) => (slot ? x.slot === slot : !x.slot && x.text === text));
  if (same) clearTimeout(same.timer);
  const id = same ? same.id : ++seq;
  const timer = setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== id);
    emit();
  }, ms);
  const t: Toast = { id, text, slot, timer };
  toasts = same ? toasts.map((x) => (x.id === id ? t : x)) : [...toasts, t];
  while (toasts.length > MAX_TOASTS) {
    clearTimeout(toasts[0].timer);
    toasts = toasts.slice(1);
  }
  emit();
}

export function Toaster() {
  const list = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => toasts,
    () => toasts,
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-28 z-[80] flex flex-col items-center gap-2 px-4">
      <AnimatePresence initial={false}>
        {list.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-[16px] border border-line bg-surface px-4 py-2.5 text-[14px] text-ink"
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
