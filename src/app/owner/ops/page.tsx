import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { OpsBoard } from "@/components/owner/ops-board";
import { AppShell } from "@/components/shell/app-shell";
import { ownerNeedsUnlock } from "@/lib/owner-passkey";
import { getViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Agents", robots: { index: false, follow: false } };

/** Live board of the work Claude runs for the owner: workflows, agents, pull requests, report emails. Owner only. */
export default async function OpsPage() {
  const viewer = await getViewer();
  if (!viewer.isOwner) notFound();
  if (await ownerNeedsUnlock(viewer.realUserId)) redirect("/owner/unlock");
  return (
    <AppShell active="none" noTopBar>
      <div className="mx-auto w-full min-w-0 max-w-[900px] overflow-x-clip px-4 py-8 sm:px-5 sm:py-10">
        <Link href="/owner" className="text-[13px] text-muted hover:text-ink">
          ← Owner panel
        </Link>
        <h1 className="mt-3 font-display text-[32px] leading-none">Agents</h1>
        <div className="mt-5">
          <OpsBoard />
        </div>
      </div>
    </AppShell>
  );
}
