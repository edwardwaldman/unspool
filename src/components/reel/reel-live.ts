"use client";

import { animate, useMotionValue, type AnimationPlaybackControls, type MotionValue } from "motion/react";
import { createContext, useContext, useEffect, useRef } from "react";

// Pausing a reel freezes its picture where it is. Endless loops (a disc's circling dots, the shapes in the side bands,
// the picture's gentle float) used to be switched off on pause: they glided back to rest, or snapped there, and
// started again from the top on resume, so every pause and unpause read as the reel resetting. Here a loop is started
// once and then only paused and played, so it carries on from the very frame it stopped on.

/** Whether the reel around this picture is playing (ReelMedia sets it; outside a reel, loops just run). */
export const ReelLive = createContext(true);

export function useReelLive() {
  return useContext(ReelLive);
}

type LoopOptions = { duration: number; ease?: "linear" | "easeInOut" | "easeOut"; times?: number[]; repeatDelay?: number };

/**
 * A value looping through `keyframes` while `live`, frozen where it is while not. It rests on the first keyframe
 * until the first time it is live (the held first frame and reduced motion never start it).
 */
export function useLoop(live: boolean, keyframes: number[], options: LoopOptions): MotionValue<number> {
  const value = useMotionValue(keyframes[0]);
  const ctl = useRef<AnimationPlaybackControls | null>(null);
  const spec = useRef({ keyframes, options });
  useEffect(() => {
    if (!live) {
      ctl.current?.pause();
      return;
    }
    if (ctl.current) ctl.current.play();
    else ctl.current = animate(value, spec.current.keyframes, { ...spec.current.options, repeat: Infinity });
  }, [live, value]);
  useEffect(
    () => () => {
      ctl.current?.stop();
      ctl.current = null;
    },
    [],
  );
  return value;
}
