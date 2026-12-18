import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { RetentionDashboard } from "@/components/owner/retention-dashboard";
import { AppShell } from "@/components/shell/app-shell";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Retention", robots: { index: false, follow: false } };

/** Cohort retention, the activation funnel and the revenue cohort, as counts only. Owner only, Face ID unlocked. */
export default async function RetentionPage() {
  const viewer = await getViewer();
  if (!viewer.isOwner) notFound();
  if (await ownerNeedsUnlock(viewer.realUserId)) redirect("/owner/unlock");
  return (
    <AppShell active="none" noTopBar>
      <div className="mx-auto w-full min-w-0 max-w-[900px] overflow-x-clip px-4 py-8 sm:px-5 sm:py-10">
        <Link href="/owner" className="text-[13px] text-muted hover:text-ink">
          ← Owner panel
        </Link>
        <h1 className="mt-3 font-display text-[32px] leading-none">Retention</h1>
        <div className="mt-5">
          <RetentionDashboard />
        </div>
      </div>
    </AppShell>
  );
}
