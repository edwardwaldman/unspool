import { reelAccent } from "@/components/reel/accent";
import { claimRate } from "@/lib/rate";
import { DEMO_SHARE, SHARE_SLUG } from "@/lib/shares";
import { clientIpHash } from "@/lib/viewer";
import { getShare, plainHook } from "./data";
import { renderShareCard } from "./og-card";

export const alt = "A reel made with Unspool";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** 1200x630 link preview for a shared reel: its hook on the reel's flat tint, accent bar, wordmark (see og-card). */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Every render costs a function run and image work: a random slug gets a plain 404 (it used to render a full image
  // for any made-up link), and one network gets 60 previews in 10 minutes.
  if (slug !== DEMO_SHARE && !SHARE_SLUG.test(slug)) return new Response("Not found", { status: 404 });
  if ((await claimRate(`og:${await clientIpHash()}`, 60, 600)) !== true) return new Response("Too many requests", { status: 429 });
  const share = await getShare(slug, false);
  if (!share) return new Response("Not found", { status: 404 });
  // Drawn in full before anything is sent, falling back to simpler cards: a hook the renderer can't draw used to fail
  // after the 200 had gone out, so the link got no preview at all.
  const card = await renderShareCard(plainHook(share.hook), reelAccent(share.index ?? 1));
  // Even the plain card failed (nothing left to draw it with): the site's own preview image, briefly cached.
  if (!card) return new Response(null, { status: 307, headers: { Location: "/og-image.png", "Cache-Control": "public, max-age=60" } });
  return new Response(card.png, {
    headers: {
      "Content-Type": "image/png",
      // Link unfurlers fetch the same preview many times: let the CDN keep it for a while.
      "Cache-Control": "public, max-age=300, s-maxage=900",
    },
  });
}
