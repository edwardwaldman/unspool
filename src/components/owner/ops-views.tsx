import Link from "next/link";
import { OpsAdvanced } from "./ops-advanced";
import { OpsBoard } from "./ops-board";
import { OpsTerminal } from "./ops-terminal";
import { AppShell } from "../shell/app-shell";

// The Agents page's three views and the tabs between them (/owner/ops, ?view=advanced, ?view=terminal). The page
// checks the owner first; this only lays the chosen view out.

export type OpsView = "overview" | "advanced" | "terminal";

const VIEWS: [OpsView, string, string][] = [
  ["overview", "Overview", "/owner/ops"],
  ["advanced", "Advanced", "/owner/ops?view=advanced"],
  ["terminal", "Terminal", "/owner/ops?view=terminal"],
];

export const opsView = (v: unknown): OpsView => (v === "advanced" || v === "terminal" ? v : "overview");

export function OpsViews({ view }: { view: OpsView }) {
  if (view === "terminal") return <OpsTerminal />;
  return (
    <AppShell active="none" noTopBar>
      <div className={`mx-auto w-full min-w-0 overflow-x-clip px-4 py-8 sm:px-5 sm:py-10 ${view === "advanced" ? "max-w-[1200px]" : "max-w-[900px]"}`}>
        <Link href="/owner" className="text-[13px] text-muted hover:text-ink">
          ← Owner panel
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-display text-[32px] leading-none">Agents</h1>
          <nav className="flex overflow-hidden rounded-full border border-line text-[13px]" aria-label="Views" data-testid="ops-views">
            {VIEWS.map(([key, label, href]) => (
              <Link key={key} href={href} aria-current={view === key ? "page" : undefined} className={`px-3.5 py-1.5 ${view === key ? "bg-thread font-semibold text-paper" : "text-muted hover:text-ink"} ${key === "terminal" ? "font-mono" : ""}`}>
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-5">{view === "advanced" ? <OpsAdvanced /> : <OpsBoard />}</div>
      </div>
    </AppShell>
  );
}
