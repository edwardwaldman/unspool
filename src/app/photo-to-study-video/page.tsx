import { GuidePage, guideMetadata } from "@/components/learn/guide-page";
import { onSite } from "@/components/analytics/site";

export const metadata = onSite(guideMetadata("photo-to-study-video"));

export default function Page() {
  return <GuidePage slug="photo-to-study-video" />;
}
