import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ReelMaker } from "@/components/owner/reel-maker";
import { AppShell } from "@/components/shell/app-shell";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reel maker", robots: { index: false, follow: false } };

/** Owner-only: paste a TikTok or Instagram link and get its before/after Unspool version. Anyone else gets a 404. */
export default async function ReelMakerPage() {
  const viewer = await getViewer();
  if (!viewer.isOwner) notFound();
  if (await ownerNeedsUnlock(viewer.realUserId)) redirect("/owner/unlock");
  return (
    <AppShell active="none" noTopBar>
      <ReelMaker />
    </AppShell>
  );
}
