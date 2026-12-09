"use client";

import { Camera } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePendingUpload } from "../upload/upload-store";
import { FILE_ACCEPT, useUploader } from "../upload/use-uploader";

/**
 * Phones only: once the hero's upload button has scrolled off screen, a bar slides up from the bottom with the same
 * action ("Snap your notes"), so nobody reading the FAQ has to scroll back up to start. Hidden again at the top and at the page's last call to action.
 * `watch` is the id of the element whose visibility decides it (the hero's start controls); `until` is the id of the
 * page's last call to action, where the bar steps aside again (so it never covers that button or the footer).
 */
export function StickyStart({ watch, until, label = "Snap your notes", sub = "First 2 reels free" }: { watch: string; until?: string; label?: string; sub?: string }) {
  const [past, setPast] = useState(false);
  const [atEnd, setAtEnd] = useState(false);
  const shown = past && !atEnd;
  const file = useRef<HTMLInputElement>(null);
  const upload = useUploader();
  const pending = usePendingUpload();
  useEffect(() => {
    // A scroll listener, not IntersectionObserver: a jump straight past an element (a fling, or tapping the status
    // bar) never makes it intersect, so the observer would never hear about it.
    const check = () => {
      const el = document.getElementById(watch);
      const end = until ? document.getElementById(until) : null;
      setPast(Boolean(el && el.getBoundingClientRect().bottom < 0));
      setAtEnd(Boolean(end && end.getBoundingClientRect().top < window.innerHeight));
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [watch, until]);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-300 lg:hidden ${shown ? "translate-y-0" : "translate-y-full"}`}
      aria-hidden={!shown}
      data-testid="sticky-start"
    >
      <input
        ref={file}
        type="file"
        accept={FILE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void upload(f);
        }}
      />
      <button
        type="button"
        tabIndex={shown ? 0 : -1}
        onClick={() => file.current?.click()}
        disabled={Boolean(pending)}
        className="flex w-full items-center justify-center gap-2.5 rounded-full bg-thread py-3.5 text-[16px] font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        <Camera size={19} strokeWidth={2.4} aria-hidden />
        {label}
        <span className="font-normal opacity-70">· {sub}</span>
      </button>
    </div>
  );
}
