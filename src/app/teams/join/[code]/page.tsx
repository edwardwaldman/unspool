import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { JoinTeam } from "@/components/teams/join-team";
import { supabaseConfigured } from "@/lib/config";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Join a team", robots: { index: false } };

/** An invite link: sign in (or sign up) first, then join. */
export default async function JoinPage({ params }: PageProps<"/teams/join/[code]">) {
  const { code } = await params;
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  if (!supabaseConfigured) redirect("/teams");
  const viewer = await getViewer();
  if (!viewer.userId) redirect(`/login?next=${encodeURIComponent(`/teams/join/${clean}`)}`);
  return (
    <AppShell active="reels" workbench>
      <JoinTeam code={clean} />
    </AppShell>
  );
}
