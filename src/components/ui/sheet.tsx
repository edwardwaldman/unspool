"use client";

import { AnimatePresence, motion, useDragControls, useIsPresent } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Taps on a sheet that is still sliding up are dropped (at least this long, at most ENTER_MAX_MS): a quick double tap
 * on More used to land its second tap on whichever row was sliding up under the finger (2x speed, music off, the device
 * voice), up to about half a second after the first. */
const ENTER_GUARD_MS = 350;
const ENTER_MAX_MS = 700;

/** The feed's navigation keys. An open sheet keeps them, so the reel behind can't scroll or play under it. */
const NAV_KEYS = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", " ", "j", "k"];

const typing = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || (t instanceof HTMLElement && t.isContentEditable);

/** Open sheets, newest last. Only the top one answers the keyboard (a sheet can open over another). */
const openSheets: object[] = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** A pop-up that isn't a sheet is open over this one: the sign-up pop-up, opened by the demo's Edit or Share's "Create
 * a free account" while the sheet stays open. Its fields keep their own Tab order (the sheet used to pull Tab back to
 * itself, so the password field couldn't be reached from the email field). */
function coveredByPopup(box: HTMLElement) {
  const own = Number(getComputedStyle(box).zIndex) || 0;
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"]')].some((d) => {
    if (box.contains(d) || !d.getClientRects().length) return false;
    // Its stacking order is that of the nearest box with a z-index (the pop-up's full-screen backdrop).
    for (let el: HTMLElement | null = d; el; el = el.parentElement) {
      const z = getComputedStyle(el).zIndex;
      if (z !== "auto") return Number(z) > own;
    }
    return false;
  });
}

type SheetProps = {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  label: string;
  locked?: boolean;
  /** Drawn in the space above the sheet. */
  above?: React.ReactNode;
  /** Stacking order; raise it to open over a pop-up. */
  z?: number;
  /** The tallest the content may be (CSS length) before it scrolls; never taller than the screen. */
  maxHeight?: string;
};

/**
 * Bottom sheet that slides up over the feed. Flat surface, 1px top rule, square corners.
 * `locked`: a hard gate. No tap-outside, swipe-down or keyboard escape; the feed behind can't be scrolled.
 * Otherwise Escape, a tap outside or a swipe down closes it.
 */
export function Sheet(props: SheetProps) {
  return <AnimatePresence>{props.open && <SheetBody key="sheet" {...props} />}</AnimatePresence>;
}

const FIT = "calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 84px)";

function SheetBody({ onClose, children, label, locked = false, above, z = 60, maxHeight }: SheetProps) {
  // Leaving: the sheet slides away but stays mounted for its exit. It must not take taps or swipes meanwhile, or the
  // next tap on the reel (Like, a swipe, opening Share) was swallowed for half a second after closing.
  const present = useIsPresent();
  const openedAt = useRef(0);
  const settled = useRef(false);
  const downInside = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const me = useRef({});
  const drag = useDragControls();
  // Taller than the screen (a phone on its side): the content scrolls, and the sheet is dragged by its handle only.
  const [overflows, setOverflows] = useState(false);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    openedAt.current = performance.now();
    const token = me.current;
    openSheets.push(token);
    // Whatever had focus before it opened (the More or Share button) gets it back when it closes, so a keyboard user
    // carries on from there instead of from the top of the page.
    const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const box = root.current;
    // Focus moves into the sheet, so keys go to it (and Space presses its buttons, not the reel behind).
    scroller.current?.focus({ preventScroll: true });
    return () => {
      const i = openSheets.indexOf(token);
      if (i >= 0) openSheets.splice(i, 1);
      const now = document.activeElement;
      // Not when focus has already moved on (another sheet opened as this one left).
      if (opener?.isConnected && (!now || now === document.body || box?.contains(now))) opener.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!present) return;
    const onKey = (e: KeyboardEvent) => {
      if (openSheets[openSheets.length - 1] !== me.current) return;
      if (e.key === "Tab" && !e.altKey && !e.ctrlKey && !e.metaKey) {
        // Tab and Shift+Tab go round the sheet's own buttons and links: before, they walked off into the page behind it.
        const box = root.current;
        if (!box || coveredByPopup(box)) return;
        const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
        const at = document.activeElement;
        const inside = at instanceof Node && box.contains(at);
        if (!items.length) {
          e.preventDefault();
          scroller.current?.focus({ preventScroll: true });
        } else if (e.shiftKey && (!inside || at === items[0] || at === scroller.current)) {
          e.preventDefault();
          items[items.length - 1].focus();
        } else if (!e.shiftKey && (!inside || at === items[items.length - 1])) {
          e.preventDefault();
          items[0].focus();
        }
        return;
      }
      if (locked) {
        // Swallow the feed's keyboard navigation (arrows, space, Escape) so the gate can't be skipped.
        if ([...NAV_KEYS, "Escape"].includes(e.key) && !typing(e.target)) {
          e.stopImmediatePropagation();
          e.preventDefault();
        }
        return;
      }
      if (e.key === "Escape") {
        // Not while typing a reel edit: Escape would throw the text away.
        if (typing(e.target)) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        close.current();
        return;
      }
      if (!NAV_KEYS.includes(e.key) || e.metaKey || e.ctrlKey || e.altKey) return;
      // The feed and the reel never see these while the sheet is open. Inside the sheet the browser still does its
      // usual thing (Space presses the focused button, the arrows scroll a long summary); outside it, nothing.
      e.stopImmediatePropagation();
      const inside = e.target instanceof Node && panel.current?.contains(e.target);
      if (!inside && !typing(e.target)) e.preventDefault();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [locked, present]);

  const off = present ? undefined : ("none" as const);
  return (
    <motion.div
      ref={root}
      className="fixed inset-0 flex items-end justify-center"
      style={{ zIndex: z, pointerEvents: off }}
      initial={{ opacity: 1 }}
      exit={{ opacity: 1 }}
      onPointerDownCapture={() => (downInside.current = true)}
      onClickCapture={(e) => {
        // A keyboard press (detail 0) is always deliberate. A tap counts only once the sheet has settled, and only if
        // the finger came down on the open sheet (not a press that started on the button underneath).
        const age = performance.now() - openedAt.current;
        const early = age < ENTER_GUARD_MS || (!settled.current && age < ENTER_MAX_MS);
        const real = e.detail === 0 || (downInside.current && !early);
        downInside.current = false;
        if (!real) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <motion.div
        className={`absolute inset-0 ${locked ? "bg-paper/85 backdrop-blur-[2px]" : "bg-paper/70"}`}
        style={{ pointerEvents: off }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.18 } }}
        onClick={locked ? undefined : onClose}
        onWheel={locked ? (e) => e.preventDefault() : undefined}
      />
      {above}
      <motion.div
        ref={panel}
        role="dialog"
        aria-label={label}
        aria-modal
        className="safe-bottom relative w-full max-w-[480px] rounded-t-[22px] border-x border-t border-line bg-surface px-6 pt-3"
        // Dragged down to close from anywhere while it fits the screen; when its content scrolls, from the handle.
        style={{ pointerEvents: off, touchAction: overflows ? undefined : "pan-x" }}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        // A quick slide out (the spring took about half a second to let go).
        exit={{ y: "100%", transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }}
        transition={{ type: "spring", damping: 34, stiffness: 320 }}
        onAnimationComplete={() => (settled.current = present)}
        drag={locked ? false : "y"}
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onPointerDown={(e) => {
          if (locked) return;
          const onHandle = (e.target as HTMLElement).closest("[data-sheet-handle]");
          if (onHandle || !overflows) drag.start(e);
        }}
        onDragEnd={(_, info) => {
          if (!locked && info.offset.y > 90) onClose();
        }}
      >
        {locked ? (
          <div className="mb-5" />
        ) : (
          <div data-sheet-handle className="-mx-6 -mt-3 mb-2 cursor-grab touch-none px-6 pb-3 pt-3">
            <div className="mx-auto h-px w-10 bg-muted" />
          </div>
        )}
        {/* The content scrolls when it is taller than the screen (a phone on its side cut off the top rows). */}
        <div
          ref={scroller}
          tabIndex={-1}
          className="overflow-y-auto overscroll-contain outline-none"
          style={{ maxHeight: maxHeight ? `min(${maxHeight}, ${FIT})` : FIT, touchAction: overflows ? "pan-y" : "pan-x" }}
        >
          {/* The room under the last row lives in here (the panel's own bottom padding is the phone's safe area), so a
              scrolled-to-the-end sheet doesn't stop with its last card on the bottom edge. */}
          <div className="pb-7">{children}</div>
        </div>
      </motion.div>
    </motion.div>
  );
}
