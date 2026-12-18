import { GuidePage, guideMetadata } from "@/components/learn/guide-page";
import { onSite } from "@/components/analytics/site";

export const metadata = onSite(guideMetadata("textbook-to-video"));

export default function Page() {
  return <GuidePage slug="textbook-to-video" />;
}
