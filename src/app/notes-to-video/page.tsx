import { guideMetadata } from "@/components/learn/guide-page";
import { NotesToVideoPage } from "@/components/learn/notes-to-video-page";
import { onSite } from "@/components/analytics/site";

export const metadata = onSite(guideMetadata("notes-to-video"));

export default function Page() {
  return <NotesToVideoPage />;
}
