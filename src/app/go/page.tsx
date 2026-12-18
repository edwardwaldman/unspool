import type { Metadata } from "next";
import { AuthModal } from "@/components/auth/auth-modal";
import { GoHero } from "@/components/go/go-hero";
import { ReducedMotion } from "@/components/ui/reduced-motion";
import { Toaster } from "@/components/ui/toast";
import { ResumeStashedUpload } from "@/components/upload/use-uploader";
import { onSite } from "@/components/analytics/site";

// The landing page for TikTok, Instagram, YouTube and paid ads (link it as /go?utm_source=tiktok).
// Kept out of search: it's a near-copy of the home page meant only for ad clicks.
export const metadata: Metadata = onSite({
  title: "Snap a photo, get study TikToks",
  description: "Snap your notes, upload a PDF or type a topic. Get short study TikToks with a voiceover, captions and a quiz. Your first reel is free.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/" },
  openGraph: { url: "/go", title: "Snap a photo, get study TikToks", description: "Snap your notes, upload a PDF or type a topic. Get short study TikToks with a voiceover, captions and a quiz. Your first reel is free.", siteName: "Unspool", type: "website", images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Unspool — One document into reels" }] },
});

export default function GoPage() {
  return (
    <>
      <ReducedMotion>
        <GoHero />
      </ReducedMotion>
      <AuthModal />
      <ResumeStashedUpload />
      <Toaster />
    </>
  );
}
