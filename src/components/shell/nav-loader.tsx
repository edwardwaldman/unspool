"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// A quick loading moment between pages: tapping a link (or the browser's back button) sweeps a lime bar across the
// top and softly dims the page for at least MIN_MS, then fades once the new page is in. Well under a second.
const MIN_MS = 280;
const MAX_MS = 8000;

export function NavLoader() {
  const path = usePathname();
  const [on, setOn] = useState(false);
  // Buttons (open a pop-up, save, log in...): just a quick lime sweep across the top, no dim.
  const [tick, setTick] = useState(0);
  const tickTimer = useRef(0);
  const started = useRef(0);
  const from = useRef(path);
  // The page currently on screen. A jump to a #section (or a back/forward between two of them) fires popstate too,
  // without changing page: comparing against this keeps the loader from starting and then waiting for a page that
  // never comes.
  const shown = useRef(path);
  const timers = useRef<number[]>([]);

  const clear = () => (timers.current.forEach((t) => window.clearTimeout(t)), (timers.current = []));
  const finish = () => {
    const wait = Math.max(0, MIN_MS - (Date.now() - started.current));
    clear();
    timers.current.push(window.setTimeout(() => setOn(false), wait));
  };
  const begin = () => {
    started.current = Date.now();
    from.current = shown.current;
    clear();
    setOn(true);
    timers.current.push(window.setTimeout(() => setOn(false), MAX_MS)); // never stuck
  };

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      const btn = el?.closest?.("button");
      if (btn) {
        // Not in the game (taps there are play), not on disabled buttons or ones that opt out.
        if (btn.disabled || btn.closest("[data-no-loader],[data-testid='thread-game']")) return;
        // Menus, toggles, fold-outs and close buttons just open, flip or close: no sweep for those.
        // Upload, + and camera buttons just open the file picker or camera: no sweep.
        if (/upload|add a document|photo|camera|snap/i.test(`${btn.getAttribute("aria-label") ?? ""} ${btn.textContent ?? ""}`)) return;
        if (btn.matches("[role='switch'],[role='radio'],[role='tab'],[aria-expanded],[aria-haspopup],[aria-label='Menu'],[aria-label^='Close'],[aria-label^='Back'],[data-no-press]")) return;
        window.clearTimeout(tickTimer.current);
        setTick((t) => t + 1);
        tickTimer.current = window.setTimeout(() => setTick(0), 420);
        return;
      }
      const a = el?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.dataset.noLoader !== undefined) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Same page (only the hash or query changes): no loader.
      if (url.pathname === window.location.pathname) return;
      begin();
    };
    const onPop = () => {
      if (window.location.pathname !== shown.current) begin();
    };
    // Capture phase: Next.js links cancel the click (to route themselves) before it would bubble up here.
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      clear();
      window.clearTimeout(tickTimer.current);
    };
    // begin/clear only touch refs and state setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The new page is in: let the loader go (after the minimum).
  useEffect(() => {
    shown.current = path;
    if (on && path !== from.current) {
      const t = window.setTimeout(finish, 0);
      return () => window.clearTimeout(t);
    }
  }, [path, on]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
    <AnimatePresence>
      {tick > 0 && !on && (
        <motion.div
          key={`tap-${tick}`}
          className="pointer-events-none fixed left-0 top-0 z-[120] h-[3px] rounded-r-full bg-thread"
          initial={{ width: "0%", opacity: 1 }}
          animate={{ width: "100%", opacity: [1, 1, 0] }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          transition={{ width: { duration: 0.34, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.42, times: [0, 0.7, 1] } }}
          aria-hidden
          data-testid="tap-loader"
        />
      )}
    </AnimatePresence>
    <AnimatePresence>
      {on && (
        <motion.div
          key="nav-loader"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          transition={{ duration: 0.1 }}
          className="pointer-events-none fixed inset-0 z-[120] bg-paper/35"
          aria-hidden
          data-testid="nav-loader"
        >
          {/* the bar races most of the way at once, then creeps until the page is in */}
          <motion.div
            className="absolute left-0 top-0 h-[3px] rounded-r-full bg-thread"
            initial={{ width: "0%" }}
            animate={{ width: ["0%", "70%", "92%"] }}
            transition={{ duration: 1.6, times: [0, 0.15, 1], ease: "easeOut" }}
          />
          <motion.span
            className="absolute left-1/2 top-1/2 -ml-4 -mt-4 block h-8 w-8 rounded-full border-[3px] border-thread/25 border-t-thread"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1, rotate: 360 }}
            transition={{ opacity: { duration: 0.15 }, scale: { duration: 0.15 }, rotate: { duration: 0.7, repeat: Infinity, ease: "linear" } }}
          />
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
