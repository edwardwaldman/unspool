import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { OwnerPanel } from "@/components/owner/owner-panel";
import { AppShell } from "@/components/shell/app-shell";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
// Its own home-screen app: "Add to Home Screen" here opens the Face ID door, not the Unspool homepage.
export const metadata: Metadata = {
  title: "Owner",
  robots: { index: false, follow: false },
  manifest: "/owner.webmanifest",
  appleWebApp: { capable: true, title: "Unspool Owner", statusBarStyle: "black" },
};

/** Owner-only: anyone else gets a 404, as if the page did not exist. */
export default async function OwnerPage() {
  const viewer = await getViewer();
  if (!viewer.isOwner) notFound(); // the real identity, even while testing as another tier
  // Signed in as the owner is enough; Face ID is only the way in when signed out (/owner/unlock).
  if (await ownerNeedsUnlock(viewer.realUserId)) redirect("/owner/unlock");
  return (
    <AppShell active="none" noTopBar>
      <OwnerPanel />
    </AppShell>
  );
}
