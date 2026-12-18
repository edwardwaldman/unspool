import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { OpsViews, opsView } from "@/components/owner/ops-views";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Agents", robots: { index: false, follow: false } };

/**
 * Live board of the work Claude runs for the owner: workflows, agents, pull requests, report emails. Owner only.
 * ?view=advanced: the technical detail (every agent, tokens, usage windows, machine, branches, checks, collector).
 * ?view=terminal: the overview and the advanced data in the owner terminal's look.
 */
export default async function OpsPage({ searchParams }: PageProps<"/owner/ops">) {
  const viewer = await getViewer();
  if (!viewer.isOwner) notFound();
  if (await ownerNeedsUnlock(viewer.realUserId)) redirect("/owner/unlock");
  return <OpsViews view={opsView((await searchParams).view)} />;
}
