import { GuidePage, guideMetadata } from "@/components/learn/guide-page";
import { onSite } from "@/components/analytics/site";

export const metadata = onSite(guideMetadata("how-to-study-a-textbook-fast"));

export default function Page() {
  return <GuidePage slug="how-to-study-a-textbook-fast" />;
}
