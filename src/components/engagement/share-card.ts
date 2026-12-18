"use client";

import { cardPath, type Score } from "./card-text";

// "Share what you learned" (switch share_card), in two steps so the phone's share sheet opens straight from a tap (iOS
// refuses navigator.share after a wait): prepare() gets the reel's public link (the owner's existing one, or a new one
// without the document title, as the Share sheet's "Create a link" makes) and draws the card; share() then hands both
// to the phone.

export type PreparedCard = { url: string; slug: string; file: File | null; image: string | null };

/** The public link for this reel: the demo's own, or the owner's (made if there isn't one yet). Null when not allowed. */
async function linkFor(reelId: string, demo: boolean): Promise<string | null> {
  if (demo) return "demo";
  const res = await fetch(`/api/reels/${encodeURIComponent(reelId)}/share`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
  const b = res ? ((await res.json().catch(() => ({}))) as { share?: { slug?: string } }) : {};
  return res?.ok && b.share?.slug ? b.share.slug : null;
}

/** The link and the drawn card, or null when no link could be made (not the owner, signed out, offline). */
export async function prepareCard(reelId: string, score: Score | null, demo: boolean): Promise<PreparedCard | null> {
  const slug = await linkFor(reelId, demo);
  if (!slug) return null;
  const url = `${window.location.origin}/r/${slug}`;
  let file: File | null = null;
  let image: string | null = null;
  try {
    const res = await fetch(cardPath(slug, score));
    const type = res.headers.get("content-type") ?? "";
    if (res.ok && type.startsWith("image/")) {
      const blob = await res.blob();
      file = new File([blob], "unspool-what-i-learned.png", { type: "image/png" });
      image = URL.createObjectURL(blob);
    }
  } catch {
    // The link alone still shares.
  }
  return { url, slug, file, image };
}

export const shareText = (score: Score | null) => (score ? `I got ${score.right}/${score.of} on this. Watch the reel:` : "Watch the reel I learned this from:");

/** Can this browser share the card as an image (not only the link)? */
export function canShareFile(card: PreparedCard) {
  try {
    return Boolean(card.file && typeof navigator.canShare === "function" && navigator.canShare({ files: [card.file] }));
  } catch {
    return false;
  }
}

/** The phone's share sheet with the card (or just the link). "copied": no share sheet here, the link was copied. */
export async function shareCard(card: PreparedCard, score: Score | null): Promise<"shared" | "copied" | "cancelled" | "failed"> {
  const text = shareText(score);
  try {
    if (canShareFile(card)) {
      await navigator.share({ files: [card.file!], text: `${text} ${card.url}`, url: card.url });
      return "shared";
    }
    if (typeof navigator.share === "function") {
      await navigator.share({ title: "Unspool", text, url: card.url });
      return "shared";
    }
    await navigator.clipboard.writeText(card.url);
    return "copied";
  } catch (err) {
    return (err as Error)?.name === "AbortError" ? "cancelled" : "failed";
  }
}
