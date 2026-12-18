import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { TeamWatch } from "@/components/teams/team-watch";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Team training", robots: { index: false } };

export default async function TeamWatchPage({ params, searchParams }: PageProps<"/teams/app/watch/[teamId]/[docId]">) {
  const { teamId, docId } = await params;
  // ?reel=N: "Keep watching" opens at the first reel not watched yet.
  const asked = Number((await searchParams).reel);
  const reel = Number.isInteger(asked) && asked > 0 ? asked : undefined;
  const viewer = await getViewer();
  if (!viewer.userId) redirect(`/login?next=${encodeURIComponent(`/teams/app/watch/${teamId}/${docId}${reel ? `?reel=${reel}` : ""}`)}`);
  return (
    <AppShell active="reels" workbench>
      <TeamWatch teamId={teamId} docId={docId} reel={reel} />
    </AppShell>
  );
}
