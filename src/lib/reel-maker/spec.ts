// The before/after reel maker's edit (owner panel, /owner/reel-maker): what goes on top of the original clip.
// Shared by the browser (live preview, chat) and the server (render). Positions are fractions of the 1080x1920 output
// frame, so the preview and the export line up at any screen size.

export const OUT_W = 1080;
export const OUT_H = 1920;
/** Longest clip the maker takes: a render has to finish inside one 300 s server function. */
export const MAX_SECONDS = 90;

export type Box = { x: number; y: number; w: number; h: number };

export type ReelSpec = {
  /** Caption until the switch. A line break starts a new line. */
  before: string;
  /** Caption from the switch on. */
  after: string;
  /** Seconds into the clip where the caption swaps. */
  switchAt: number;
  /** The dark plate that covers the clip's own caption and carries the new one. */
  box: Box;
  /** Caption size in px on the 1080-wide frame. */
  textSize: number;
  /** Plate darkness, 0 (clear) to 1 (solid). */
  opacity: number;
  /** Also smudge out what's under the plate (the old caption), so none shows through a see-through plate. */
  hideUnder: boolean;
};

/** Where the clip sits in the 1080x1920 frame: scaled to the full width, centred, black above and below. */
export function videoRect(srcW: number, srcH: number): Box {
  const w = OUT_W;
  let h = Math.round((srcH / srcW) * OUT_W);
  if (h > OUT_H) {
    // taller than 9:16: fit the height instead
    const fw = Math.round((srcW / srcH) * OUT_H);
    return { x: (OUT_W - fw) / 2 / OUT_W, y: 0, w: fw / OUT_W, h: 1 };
  }
  h -= h % 2;
  return { x: 0, y: (OUT_H - h) / 2 / OUT_H, w: w / OUT_W, h: h / OUT_H };
}

export const DEFAULT_SPEC: ReelSpec = {
  before: "before:\nstudying for two hours",
  after: "after:\nPDF → reels with unspool.cc",
  switchAt: 0,
  box: { x: 0.2, y: 0.545, w: 0.6, h: 0.085 },
  textSize: 46,
  opacity: 0.88,
  hideUnder: true,
};

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => {
  const v = typeof n === "number" && Number.isFinite(n) ? n : fallback;
  return Math.min(hi, Math.max(lo, v));
};
const text = (s: unknown, fallback: string) => (typeof s === "string" ? s.replace(/\r/g, "").slice(0, 200) : fallback);

/** A spec from untrusted input (the browser, the chat model): every field present and in range. */
export function cleanSpec(input: unknown, duration?: number): ReelSpec {
  const s = (input && typeof input === "object" ? input : {}) as Partial<ReelSpec>;
  const b = (s.box && typeof s.box === "object" ? s.box : {}) as Partial<Box>;
  const w = clamp(b.w, 0.05, 1, DEFAULT_SPEC.box.w);
  const h = clamp(b.h, 0.02, 0.5, DEFAULT_SPEC.box.h);
  return {
    before: text(s.before, DEFAULT_SPEC.before),
    after: text(s.after, DEFAULT_SPEC.after),
    switchAt: clamp(s.switchAt, 0, duration ?? MAX_SECONDS, DEFAULT_SPEC.switchAt),
    box: { x: clamp(b.x, 0, 1 - w, DEFAULT_SPEC.box.x), y: clamp(b.y, 0, 1 - h, DEFAULT_SPEC.box.y), w, h },
    textSize: Math.round(clamp(s.textSize, 20, 110, DEFAULT_SPEC.textSize)),
    opacity: clamp(s.opacity, 0, 1, DEFAULT_SPEC.opacity),
    hideUnder: typeof s.hideUnder === "boolean" ? s.hideUnder : DEFAULT_SPEC.hideUnder,
  };
}

/** What the server learned about a clip: shown in the editor and given to the chat. */
export type ClipInfo = {
  id: string;
  duration: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  /** Scene cuts, in seconds. */
  cuts: number[];
  /** The best guess for the switch, and why. */
  suggestedSwitch: number;
  switchWhy: string;
  /** Where the clip's own caption was found (output-frame fractions), or null when none was seen. */
  captionBox: Box | null;
  /** The clip's own caption texts, as read from the frames (to help write the new ones). */
  captionText: string[];
  source: "tiktok" | "instagram" | "upload";
  sourceUrl?: string;
};

export type ChatTurn = { role: "user" | "assistant"; text: string };
