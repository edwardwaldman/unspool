"use client";

import { MotionConfig } from "motion/react";

/**
 * Honours the system's Reduce Motion setting for every motion component inside: moves, turns, scaling and size
 * changes jump straight to their end (fades still run). Motion's own default ignores the setting, so without this
 * the landing's spinning badge, bouncing arrows and floating tags kept going for people who asked for stillness.
 */
export function ReducedMotion({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
