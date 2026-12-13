// Stage 2: script.md (3 hook options, the chosen one and why, lines with source tags, voice text, sources).
import fs from "node:fs";
import { ask } from "../lib/claude.mjs";
import { writeJson } from "../lib/paths.mjs";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "hooks", "chosen", "why", "formula", "lines", "sources"],
  properties: {
    title: { type: "string" },
    hooks: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["text", "pattern", "stop", "truth", "speed", "visual", "loop"],
        properties: {
          text: { type: "string" }, pattern: { type: "string" },
          stop: { type: "integer" }, truth: { type: "integer" }, speed: { type: "integer" }, visual: { type: "integer" }, loop: { type: "integer" },
        },
      },
    },
    chosen: { type: "integer", description: "1-based index into hooks" },
    why: { type: "string" },
    formula: { type: "string", enum: ["hook-setup-payoff", "N parts, one order"] },
    lines: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["role", "part_n", "text", "sources"],
        properties: {
          role: { type: "string", enum: ["hook", "setup", "beat", "twist", "part", "mistake", "fix", "cta", "loop"], description: "part = one walkthrough part (numbered in order when rendered: part 1, part 2...); a part may span two lines, then repeat the role and set part_n the same" },
          part_n: { type: "integer", description: "for role part: which part (1-based); 0 otherwise" },
          text: { type: "string" },
          sources: { type: "array", items: { type: "integer" } },
        },
      },
    },
    sources: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["n", "citation", "url"], properties: { n: { type: "integer" }, citation: { type: "string" }, url: { type: "string" } } },
    },
  },
};

export function renderScriptMd(s) {
  const L = [`# ${s.title}`, "", "## Hook options"];
  s.hooks.forEach((h, i) => {
    const total = h.stop + h.truth + h.speed + h.visual + h.loop;
    L.push(`${i + 1}. "${h.text}" (${h.pattern}) - scores: stop ${h.stop}, truth ${h.truth}, speed ${h.speed}, visual ${h.visual}, loop ${h.loop} = ${total}`);
  });
  L.push("", `**Chosen:** ${s.chosen}. ${s.why}`, `**Formula:** ${s.formula || "hook-setup-payoff"}`, "", "## Script", "| # | Role | Line | Sources |", "|---|------|------|---------|");
  s.lines.forEach((l, i) => L.push(`| ${i + 1} | ${l.role === "part" ? `part ${l.part_n || 1}` : l.role} | ${l.text} | ${l.sources.length ? l.sources.map((n) => `[${n}]`).join("") : "[-]"} |`));
  L.push("", "## Voice text", s.lines.map((l) => l.text).join(" "), "", "## Sources");
  s.sources.forEach((src) => L.push(`${src.n}. ${src.citation} ${src.url}`));
  return L.join("\n") + "\n";
}

export async function script(topic, P, { extra = "" } = {}) {
  const research = fs.readFileSync(P.research, "utf8");
  const user = `Topic: "${topic}"

<research>
${research}
</research>

Write the script for this short, following rules/script.md and rules/hook.md exactly:
- Three hook options using three different patterns from hook.md, each scored 1-5 on stop, truth, speed, visual, loop. Pick the strongest (truth must be 5) and say why in one or two sentences.
- Pick the formula (script.md): "hook-setup-payoff" or, for a process or system with parts, "N parts, one order" (hook = the count and the order; one part per beat in the promised order, each opening on the part's name; then the classic mistake and the fix; CTA; loop).
- For hook-setup-payoff, the lines in order: hook (the chosen hook, verbatim), setup (1 line), 3-5 payoff beats (1-2 lines each), twist/best point last, an optional CTA (max one short line; if a product is named in the topic brief, mention it there only), and a loop-back last line that leads into the hook.
- 6-12 words per sentence (fragments allowed), one idea each, contractions, no filler, ~60-85 words total (25-35 s at about 2.5 words/s). First line 8 words or fewer with the payload word early.
- Write numbers as digits for statistics ("61%", "1885").
- Every factual line lists the research source numbers it relies on (use the numbers from the research Sources list, S1 -> 1). Lines with no claim get an empty list.
- The sources array lists every source used: n, full citation, URL.
${extra}`;
  const { json } = await ask({ user, schema: SCHEMA, effort: "high", label: "script" });
  writeJson(P.scriptJson, json);
  fs.writeFileSync(P.script, renderScriptMd(json));
  return json;
}

// The exact text sent to text-to-speech: the "## Voice text" section, or the Line column joined.
export function voiceText(md) {
  const m = md.match(/^## Voice text\s*\n([\s\S]*?)(?=\n## |\s*$)/m);
  if (m && m[1].trim()) return m[1].trim().replace(/\s+/g, " ");
  const rows = [...md.matchAll(/^\|\s*\d+\s*\|[^|]*\|([^|]+)\|/gm)].map((r) => r[1].trim());
  if (!rows.length) throw new Error("script.md has no '## Voice text' section and no script table");
  return rows.join(" ");
}

// Lines of the script table (for shots + timing checks).
export function scriptLines(md) {
  return [...md.matchAll(/^\|\s*(\d+)\s*\|\s*([a-z][a-z0-9 ]*?)\s*\|([^|]+)\|/gm)].map((r) => ({ n: Number(r[1]), role: r[2], text: r[3].trim() }));
}
