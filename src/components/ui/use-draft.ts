"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * useState for text someone is typing, kept in sessionStorage. Pulling down Control Center, taking a call or going
 * to another app can end with the phone closing the tab; coming back to an empty box (or a wiped form) is worse
 * than any error. Read after mount, so the server render and the first client render agree. Clear it once sent.
 */
export function useDraft(key: string, initial = ""): [string, (v: string) => void, () => void] {
  const storageKey = `unspool:draft:${key}`;
  const [value, setValue] = useState(initial);
  const loaded = useRef(false);
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem(storageKey);
    } catch {}
    // Deferred a tick: restoring is a one-off sync from storage after the first render, not render-time state.
    const t = window.setTimeout(() => {
      loaded.current = true;
      if (saved) setValue(saved);
    }, 0);
    return () => window.clearTimeout(t);
  }, [storageKey]);
  const set = useCallback(
    (v: string) => {
      setValue(v);
      try {
        if (v) sessionStorage.setItem(storageKey, v.slice(0, 20000));
        else sessionStorage.removeItem(storageKey);
      } catch {}
    },
    [storageKey],
  );
  const clear = useCallback(() => set(""), [set]);
  return [value, set, clear];
}
