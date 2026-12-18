import { GuidePage, guideMetadata } from "@/components/learn/guide-page";
import { onSite } from "@/components/analytics/site";

export const metadata = onSite(guideMetadata("ai-study-app"));

export default function Page() {
  return <GuidePage slug="ai-study-app" />;
}
