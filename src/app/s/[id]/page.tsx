import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { DemoVideos } from "@/components/spool/demo-videos";
import { SpoolFeed } from "@/components/spool/spool-feed";
import { onSite } from "@/components/analytics/site";

export async function generateMetadata({ params }: PageProps<"/s/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (id !== "demo") return { title: "Your spool", robots: { index: false } };
  // The public demo is the one spool search engines should see.
  const description = "Watch three sample study reels Unspool made from real documents: a hook, voiceover, captions and a quiz in every one.";
  return onSite({
    title: "Watch a demo",
    description,
    alternates: { canonical: "/s/demo" },
    openGraph: {
      url: "/s/demo",
      title: "Unspool demo — documents turned into reels",
      description,
      type: "video.other",
      videos: [{ url: "/demo/reel-1.mp4", type: "video/mp4", width: 720, height: 1280 }],
      images: [{ url: "/demo/reel-1.jpg", width: 720, height: 1280, alt: "An Unspool sample reel" }],
    },
    // X crops a tall frame badly in a large card: the wide site image there.
    twitter: { card: "summary_large_image", title: "Unspool demo — documents turned into reels", description, images: ["/og-image.png"] },
  });
}

/** Spool ids are UUIDs: anything else is a broken link, answered with a real 404 instead of an empty app shell. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SpoolPage({ params }: PageProps<"/s/[id]">) {
  const { id } = await params;
  if (id !== "demo" && !UUID.test(id)) notFound();
  return (
    <AppShell active="reels" workbench>
      {id === "demo" ? (
        <DemoVideos />
      ) : (
        <Suspense>
          <SpoolFeed id={id} />
        </Suspense>
      )}
    </AppShell>
  );
}
