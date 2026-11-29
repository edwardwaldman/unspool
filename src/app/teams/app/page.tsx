import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { TeamsApp } from "@/components/teams/teams-app";
import { supabaseConfigured } from "@/lib/config";
import { canCreateTeams, myTeams } from "@/lib/teams";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your team", robots: { index: false } };

/** Unspool for Teams: the team workspace (sign-in required). */
export default async function TeamsAppPage() {
  if (!supabaseConfigured) redirect("/teams");
  const viewer = await getViewer();
  if (!viewer.userId) redirect("/login?next=/teams/app");
  // Only enterprise accounts start teams; everyone else gets in with an invite link. Not in a team and can't make
  // one: show them what Unspool for Teams is instead of an empty workspace.
  const canCreate = canCreateTeams(viewer);
  if (!canCreate && !(await myTeams(viewer.userId)).length) redirect("/teams");
  return (
    <AppShell active="reels" workbench>
      <Suspense>
        <TeamsApp canCreate={canCreate} />
      </Suspense>
    </AppShell>
  );
}
