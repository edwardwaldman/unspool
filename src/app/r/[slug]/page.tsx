import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { PublicReel } from "@/components/share/public-reel";
import { headers } from "next/headers";
import { claimRate } from "@/lib/rate";
import { countShareView } from "@/lib/shares";
import { clientIpHash } from "@/lib/viewer";
import { getShare, plainHook } from "./data";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/r/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const share = await getShare(slug);
  if (!share) return { title: "Reel not found", robots: { index: false } };
  const title = `${plainHook(share.hook)} (made with Unspool)`;
  const description = "Watch this reel, then turn any document into reels. Your first 2 reels are free.";
  return {
    title: { absolute: title },
    description,
    robots: { index: false, follow: true },
    alternates: { canonical: `/r/${share.slug}` },
    openGraph: { title, description, type: "video.other", siteName: "Unspool", url: `/r/${share.slug}` },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function SharePage({ params }: PageProps<"/r/[slug]">) {
  const { slug } = await params;
  // Each view is several database reads and media signings: one network gets 120 share pages in 10 minutes.
  const net = await clientIpHash();
  if ((await claimRate(`sharepage:${net}`, 120, 600)) === false) notFound();
  const share = await getShare(slug);
  if (!share) notFound();
  // A view counts once per network per day, and never for link-preview bots: every GET used to count, so anyone
  // could set the owner's "N views" to any number.
  const ua = (await headers()).get("user-agent") ?? "";
  const bot = /bot|crawl|spider|preview|facebookexternalhit|slack|whatsapp|telegram|discord|embed|curl|wget|python|headless/i.test(ua);
  if (!bot) after(async () => {
    if ((await claimRate(`shareview:${share.slug}:${net}`, 1, 86400)) === true) await countShareView(share.slug);
  });
  return <PublicReel spool={share.spool} reel={share.reel} slug={share.slug} />;
}
