import { Stat } from "./Stat";
import { Curve } from "./Curve";
import { Bars } from "./Bars";
import { Syllables } from "./Syllables";
import { Portrait } from "./Portrait";
import { Timeline } from "./Timeline";
import { Kinetic } from "./Kinetic";
import { Split } from "./Split";
import { Phone } from "./Phone";
import { Exploded } from "./Exploded";
import { Sketch } from "./Sketch";
import { Desk } from "./Desk";
import { Unspool } from "./Unspool";
import { Race } from "./Race";
import { Studio } from "./Studio";

export const SCENES: Record<string, any> = {
  stat: Stat, curve: Curve, bars: Bars, syllables: Syllables, portrait: Portrait,
  timeline: Timeline, kinetic: Kinetic, split: Split, phone: Phone, cta: Phone, exploded: Exploded,
  sketch: Sketch, desk: Desk, unspool: Unspool, race: Race, studio: Studio,
};
