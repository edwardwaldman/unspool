import { entitlementFor } from "./credits";
import { isDefaultStyle, parseReelStyle, type ReelStyle } from "./reel-style";
import type { Viewer } from "./viewer";

// Both gates read the tier the account's features come from (entitlementFor): the same one the app shows and the reel
// menu decides on (usage.tier, feed.tsx). On the free trial that's Ultra, whatever plan it turns into. They used to read
// the billing tier (tierOf: Plus on a trial), so a trial was offered "Edit this reel" and then told it was a Pro feature.

/** Reel style comes with every paid plan: Plus, Pro, Ultra, the free trial (Ultra's features) and the owner (as Ultra). */
export function canEditStyle(viewer: Viewer) {
  if (!viewer.userId) return false;
  const tier = entitlementFor(viewer.profile).tier;
  return tier === "plus" || tier === "pro" || tier === "ultra";
}

/** Editing a reel ("make it simpler", "add an example") stays Pro and Ultra (and the free trial, which has Ultra's features). */
export function canEditReels(viewer: Viewer) {
  if (!viewer.userId) return false;
  const tier = entitlementFor(viewer.profile).tier;
  return tier === "pro" || tier === "ultra";
}

/** The style the viewer's own reels play with, or null for the default look (free tiers always get the default). */
export function styleForViewer(viewer: Viewer): ReelStyle | null {
  if (!canEditStyle(viewer) || !viewer.profile?.reel_style) return null;
  const style = parseReelStyle(viewer.profile.reel_style);
  return isDefaultStyle(style) ? null : style;
}
