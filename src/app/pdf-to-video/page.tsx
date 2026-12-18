import { GuidePage, guideMetadata } from "@/components/learn/guide-page";
import { onSite } from "@/components/analytics/site";

export const metadata = onSite(guideMetadata("pdf-to-video"));

export default function Page() {
  return <GuidePage slug="pdf-to-video" />;
}
