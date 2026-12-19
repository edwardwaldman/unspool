import { Subject } from "./subject";
import { HeartExterior } from "../heart/HeartExterior";
import { HeartSection } from "../heart/HeartSection";
import { HeadSide } from "../head/HeadSide";
import { HeadSection } from "../head/HeadSection";
import { PcBoard } from "../board/PcBoard";

// Every subject the renderer can draw, by the `name` in its *.subject.json. Add new organs / objects here.
export const SUBJECTS: Record<string, Subject> = {
  "heart-exterior": HeartExterior,
  "heart-section": HeartSection,
  "head-side": HeadSide,
  "head-section": HeadSection,
  "pc-board": PcBoard,
};
