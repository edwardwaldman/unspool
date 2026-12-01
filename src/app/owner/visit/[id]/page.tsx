import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { VisitDetail } from "@/components/owner/owner-panel";
import { AppShell } from "@/components/shell/app-shell";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { getViewer } from "@/lib/viewer";
import { visitById } from "@/lib/visits";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Visit", robots: { index: false, follow: false } };

/** One visit, step by step, at a link the owner can paste anywhere. Owner-only: anyone else gets a 404. */
export default async function VisitPage({ params }: PageProps<"/owner/visit/[id]">) {
  const viewer = await getViewer();
  if (!viewer.isOwner) notFound();
  const { id } = await params;
  if (await ownerNeedsUnlock(viewer.realUserId)) redirect("/owner/unlock");
  const visit = await visitById(id);
  if (!visit) notFound();
  return (
    <AppShell active="none" noTopBar>
      <VisitDetail v={visit} />
    </AppShell>
  );
}
