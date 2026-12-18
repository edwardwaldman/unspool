import { OG_SIZE, OG_TYPE, ogAlt, ogImage } from "@/components/landing/seo/og-card";

export const alt = ogAlt("lecture-slides-to-video");
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return ogImage("lecture-slides-to-video");
}
