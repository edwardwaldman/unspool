export type Word = { word: string; start: number; end: number };
export type Beat = { word_index: number; word?: string; frame?: number; action?: string; sfx?: string; punch?: boolean };
export type Shot = {
  id: string;
  type: string;
  word_index: number;
  word?: string;
  frame?: number;
  line?: string;
  key?: boolean;
  camera?: "punch" | "slide-left" | "slide-right" | "slide-up" | "zoom-out" | "none" | "pan-left" | "pan-right" | "pan-up" | "pan-down" | "dolly-in" | "dolly-out" | "switch" | "join";
  overlays?: any[];
  mascot?: boolean;
  focus?: [number, number];
  push?: number;
  sfx?: string;
  source?: string;
  props?: Record<string, any>;
  beats?: Beat[];
};
export type ShotsFile = {
  fps?: number;
  shots: Shot[];
  caption_icons?: Record<string, string>;
  caption_keys?: number[];
  hook_payload_index?: number;
  mascot?: { word_index: number; word?: string; pose: string; side?: "left" | "right"; hold?: number }[] | false;
};
export type Style = any;
export type ReelProps = {
  shots: ShotsFile;
  words: Word[];
  style: Style;
  durationInFrames: number;
};
// Props every scene receives.
export type SceneProps = {
  shot: Shot;
  f: number; // frame relative to the shot start (can be > duration during exit)
  dur: number; // frames until the next shot starts
  beats: number[]; // beat frames relative to the shot start, in beats[] order
  style: Style;
  exit?: number; // 0 -> 1 over the frames before a camera move carries this shot away: labels and callouts fade out first
};
