import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExperimentsDashboard, ExperimentsTerminal } from "@/components/owner/experiments-dashboard";
import { AppShell } from "@/components/shell/app-shell";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Tests & experiments", robots: { index: false, follow: false } };

/** The owner's A/B test results and switches. ?view=terminal: the terminal view's look. Owner only, Face ID unlocked. */
export default async function ExperimentsPage({ searchParams }: PageProps<"/owner/experiments">) {
  const viewer = await getViewer();
  if (!viewer.isOwner) notFound();
  if (await ownerNeedsUnlock(viewer.realUserId)) redirect("/owner/unlock");
  if ((await searchParams).view === "terminal") return <ExperimentsTerminal />;
  return (
    <AppShell active="none" noTopBar>
      <div className="mx-auto w-full min-w-0 max-w-[900px] overflow-x-clip px-4 py-8 sm:px-5 sm:py-10">
        <div className="flex items-center justify-between gap-3 text-[13px]">
          <Link href="/owner" className="text-muted hover:text-ink">
            ← Owner panel
          </Link>
          <Link href="/owner/experiments?view=terminal" className="hidden font-mono text-muted hover:text-ink sm:inline">
            terminal view ↗
          </Link>
        </div>
        <h1 className="mt-3 font-display text-[32px] leading-none">Tests &amp; experiments</h1>
        <div className="mt-5">
          <ExperimentsDashboard />
        </div>
      </div>
    </AppShell>
  );
}
