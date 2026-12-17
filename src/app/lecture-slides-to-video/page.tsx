import { SeoLandingPage, seoMetadata } from "@/components/landing/seo/seo-page";

export const metadata = seoMetadata("lecture-slides-to-video");

export default function Page() {
  return <SeoLandingPage slug="lecture-slides-to-video" />;
}
