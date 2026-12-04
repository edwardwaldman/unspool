// Reel lab: tiny checks for the normalizer's in-place repairs, each with a minimal input that used to come out wrong.
//   npx tsx scripts/reel-lab/check-normalizer.ts
import assert from "node:assert/strict";
import { repairVisuals, type Beat } from "../../src/lib/schema";

const beat = (say: string, visual: Beat["visual"]): Beat => ({ say, visual });
const list = (title: string, labels: string[]): Beat["visual"] => ({ type: "list", title, items: labels.map((label) => ({ icon: "check", label, color: "" })) });
const labels = (b: Beat) => (b.visual.type === "list" ? b.visual.items.map((it) => it.label) : []);

// A cheat-sheet list whose line answers each item: every row gets its answer.
{
  const [b] = repairVisuals({ beats: [beat("Mitochondria? They make energy. Ribosomes? Build proteins. The *nucleus*? Stores DNA.", list("CHEAT SHEET", ["Mitochondria", "Ribosomes", "Nucleus"]))] }).beats;
  assert.deepEqual(labels(b), ["Mitochondria · Make energy", "Ribosomes · Build proteins", "Nucleus · Stores DNA"]);
}
// "sage for buttons, coral for warnings, and butter for highlights": answers between commas.
{
  const [b] = repairVisuals({ beats: [beat("Sage for buttons, coral for warnings, and butter for highlights.", list("THREE JOBS", ["SAGE", "CORAL", "BUTTER"]))] }).beats;
  assert.deepEqual(labels(b), ["SAGE · For buttons", "CORAL · For warnings", "BUTTER · For highlights"]);
}
// A line that only names the items (or answers some of them) leaves the list alone.
{
  const [a, c, d] = repairVisuals({
    beats: [
      beat("You need a pen, paper and a calculator for the exam.", list("BRING", ["Pen", "Paper", "Calculator"])),
      beat("France, Britain and Russia.", list("THE ALLIES", ["France", "Britain", "Russia"])),
      beat("Sage is the background colour.", list("COLOURS", ["Sage · background", "Coral · warnings"])),
    ],
  }).beats;
  assert.deepEqual(labels(a), ["Pen", "Paper", "Calculator"]);
  assert.deepEqual(labels(c), ["France", "Britain", "Russia"]);
  assert.deepEqual(labels(d), ["Sage · background", "Coral · warnings"]);
}
// Running the repair twice changes nothing more (the player repairs reels the writer already normalized).
{
  const once = repairVisuals({ beats: [beat("Mitochondria? They make energy. Ribosomes? Build proteins.", list("", ["Mitochondria", "Ribosomes"]))] });
  assert.deepEqual(repairVisuals(once), once);
}

console.log("normalizer checks passed");
