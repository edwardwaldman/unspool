"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// A short loading moment between pages: tapping a link (or the browser's back button) shows a soft spinner over
// the page for at least MIN_MS, then it fades once the new page is in. Feels intentional instead of a hard jump.
const MIN_MS = 450;
const MAX_MS = 8000;

export function NavLoader() {
  const path = usePathname();
  const [on, setOn] = useState(false);
  const started = useRef(0);
  const from = useRef(path);
  const timers = useRef<number[]>([]);

  const clear = () => (timers.current.forEach((t) => window.clearTimeout(t)), (timers.current = []));
  const finish = () => {
    const wait = Math.max(0, MIN_MS - (Date.now() - started.current));
    clear();
    timers.current.push(window.setTimeout(() => setOn(false), wait));
  };
  const begin = () => {
    started.current = Date.now();
    from.current = window.location.pathname;
    clear();
    setOn(true);
    timers.current.push(window.setTimeout(() => setOn(false), MAX_MS)); // never stuck
  };

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.dataset.noLoader !== undefined) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Same page (only the hash or query changes): no loader.
      if (url.pathname === window.location.pathname) return;
      begin();
    };
    const onPop = () => begin();
    // Capture phase: Next.js links cancel the click (to route themselves) before it would bubble up here.
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
      clear();
    };
    // begin/clear only touch refs and state setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The new page is in: let the loader go (after the minimum).
  useEffect(() => {
    if (on && path !== from.current) {
      const t = window.setTimeout(finish, 0);
      return () => window.clearTimeout(t);
    }
  }, [path, on]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AnimatePresence>
      {on && (
        <motion.div
          key="nav-loader"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          transition={{ duration: 0.15 }}
          className="pointer-events-none fixed inset-0 z-[120] flex items-center justify-center bg-paper/80 backdrop-blur-[2px]"
          aria-hidden
          data-testid="nav-loader"
        >
          <motion.span
            className="block h-10 w-10 rounded-full border-[3px] border-thread/25 border-t-thread"
            animate={{ rotate: 360 }}
            transition={{ duration: 0.8, repeat: Infinity, ease: "linear" }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
