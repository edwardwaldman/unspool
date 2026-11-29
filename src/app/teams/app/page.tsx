import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { TeamsApp } from "@/components/teams/teams-app";
import { supabaseConfigured } from "@/lib/config";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your team", robots: { index: false } };

/** Unspool for Teams: the team workspace (sign-in required). */
export default async function TeamsAppPage() {
  if (!supabaseConfigured) redirect("/teams");
  const viewer = await getViewer();
  if (!viewer.userId) redirect("/login?next=/teams/app");
  return (
    <AppShell active="reels" workbench>
      <Suspense>
        <TeamsApp />
      </Suspense>
    </AppShell>
  );
}
