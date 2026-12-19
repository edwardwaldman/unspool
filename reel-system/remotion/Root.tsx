import React from "react";
import { Composition } from "remotion";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/800.css";
import "@fontsource/patrick-hand/400.css";
import "@fontsource/caveat/500.css";
import "@fontsource/caveat/700.css";
import "@fontsource/source-serif-4/400.css";
import "@fontsource/source-serif-4/700.css";
import { Reel } from "./Reel";
import style from "../rules/style-default.json";

const demo = {
  shots: { shots: [{ id: "s1", type: "stat", word_index: 0, props: { value: 66, suffix: "%", label: "Studio preview" } }] },
  words: [{ word: "Preview", start: 0, end: 0.5 }],
  style,
  durationInFrames: 90,
};

export const Root: React.FC = () => (
  <Composition
    id="Reel"
    component={Reel as any}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={90}
    defaultProps={demo as any}
    calculateMetadata={({ props }: any) => ({ durationInFrames: props.durationInFrames, fps: props.style?.canvas?.fps ?? 30 })}
  />
);
