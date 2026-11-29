import type { Metadata } from "next";
import { AppShell } from "@/components/shell/app-shell";
import { GamePage } from "@/components/game/game-page";

export const metadata: Metadata = { title: "Game", robots: { index: false } };

/** The loading screen's mini game on its own, with a daily challenge. */
export default function Game() {
  return (
    <AppShell active="reels" workbench>
      <GamePage />
    </AppShell>
  );
}
