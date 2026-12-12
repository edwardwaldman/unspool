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
  camera?: "punch" | "slide-left" | "slide-right" | "slide-up" | "zoom-out" | "none";
  sfx?: string;
  source?: string;
  props?: Record<string, any>;
  beats?: Beat[];
};
export type ShotsFile = {
  fps?: number;
  shots: Shot[];
  caption_icons?: Record<string, string>;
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
};
