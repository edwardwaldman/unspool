"use client";

import { useEffect, useLayoutEffect, type RefObject } from "react";

// Big type that always fits its box. Sizes worked out from the letter count are only a guess (the display face, its
// tight tracking and the fallback font before it loads all differ): "100%" at 96 px ran past both sides of a 320 px
// phone's stage, the "%" cut off and the "1" against the edge. Measured once drawn instead, the text shrinks until it
// fits, whatever it says.

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Shrinks `ref`'s font size (never above `max`, in px or a CSS size such as "min(29px, 6.7cqw)"; never below `min`
 * px) until its widest unbreakable run (a figure on one line, or the longest word of text that wraps) fits the width
 * the element may take: 100% of its container, within its own max-width. Room is kept for the ink that hangs past the last letter's box with tight tracking.
 * Measured on layout boxes, so the visual's own pop-in scale and the frame's camera moves don't fool it. Refits when
 * the container changes size and when web fonts finish loading; `key` refits when the text changes.
 */
export function useFitText(ref: RefObject<HTMLElement | null>, max: number | string, key: unknown, min = 14) {
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const s = el.style;
      const saved = [s.width, s.maxWidth, s.minWidth] as const;
      s.fontSize = typeof max === "number" ? `${max}px` : max;
      s.width = "100%";
      const avail = el.clientWidth;
      s.maxWidth = "none";
      s.minWidth = "0";
      s.width = "min-content";
      let size = parseFloat(getComputedStyle(el).fontSize);
      for (let pass = 0; pass < 8 && avail > 0; pass++) {
        // 5% of the size spare: tight tracking pulls the last letter's box in, but not its ink.
        const need = el.offsetWidth + size * 0.05;
        if (!(size > min) || need <= avail) break;
        size = Math.max(min, Math.floor(((size * avail) / need) * 4) / 4);
        s.fontSize = `${size}px`;
      }
      [s.width, s.maxWidth, s.minWidth] = saved;
    };
    fit();
    let raf = 0;
    const later = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(fit);
    };
    const ro = new ResizeObserver(later);
    if (el.parentElement) ro.observe(el.parentElement);
    const fonts = document.fonts;
    void fonts?.ready.then(later);
    fonts?.addEventListener?.("loadingdone", later);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      fonts?.removeEventListener?.("loadingdone", later);
    };
  }, [ref, max, min, key]);
}
